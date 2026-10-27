import { workspaceAccess } from './workspace-access.service';
import { StudentProfile } from '../models/student-profile.model';
import { User } from '../models/user.model';
import { SeatAllocation } from '../models/seat-allocation.model';
import { Seat } from '../models/seat.model';
import { SubscriptionPlan } from '../models/subscription-plan.model';
import { StudentSubscription } from '../models/student-subscription.model';
import { WorkspaceSubscription } from '../models/workspace-subscription.model';
import { SaaSPlan } from '../models/saas-plan.model';
import { BadRequestException } from '../middlewares/error.middleware';

export class WhatsAppService {
  private static customTemplates: any[] = [];

  async getTemplates(workspaceId: string) {
    const defaultTemplates = [
      {
        id: 'fee_reminder',
        name: 'Fee Due Reminder',
        text: 'Dear {{studentName}}, your fee of {{amount}} is outstanding. Please pay by {{dueDate}} to avoid seat suspension. Team StudyFlow.',
      },
      {
        id: 'renewal_reminder',
        name: 'Plan Renewal Alert',
        text: 'Hello {{studentName}}, your study hall subscription expires on {{endDate}}. Renew your plan today to retain seat {{seatNumber}}. Team StudyFlow.',
      },
      {
        id: 'holiday_notice',
        name: 'Holiday Announcement',
        text: 'Notice: The study hall branch {{branchName}} will remain closed on {{holidayDate}} due to {{reason}}. Classes resume on {{resumeDate}}.',
      },
      {
        id: 'general_notice',
        name: 'General Announcement',
        text: 'Dear Students, {{message}}. Thank you for your cooperation.',
      },
    ];

    return [
      ...defaultTemplates,
      ...WhatsAppService.customTemplates.filter(
        (t) => t.workspaceId === workspaceId,
      ),
    ];
  }

  async createTemplate(workspaceId: string, data: any) {
    const id = `custom_${Date.now()}`;
    const newTemplate = {
      id,
      workspaceId,
      name: data.name,
      text: data.text,
    };
    WhatsAppService.customTemplates.push(newTemplate);
    return newTemplate;
  }

  async sendMessage(workspaceId: string, studentProfileId: string, data: any) {
    if ((await workspaceAccess(workspaceId)).mode !== 'FULL') return null;
    const { templateId, customVariables } = data;

    const student = await StudentProfile.findOne({
      where: { id: studentProfileId, workspaceId, status: 'APPROVED' },
      include: [
        {
          model: User,
          required: true,
        },
      ],
    });

    if (!student || !student.user) {
      return null;
    }

    const templates = await this.getTemplates(workspaceId);
    const template = templates.find((t) => t.id === templateId);
    const templateText = template ? template.text : 'Broadcast message';

    const recipient = student.contactMobile || 'Unknown';
    let message = templateText.replace('{{studentName}}', student.displayName);

    if (customVariables) {
      Object.keys(customVariables).forEach((key) => {
        message = message.replace(`{{${key}}}`, customVariables[key]);
      });
    }

    return {
      workspaceId,
      recipient,
      message,
      status: 'SENT',
      sentAt: new Date().toISOString(),
    };
  }

  async sendBroadcast(workspaceId: string, data: any) {
    const subscription = await WorkspaceSubscription.findOne({
      where: { workspaceId },
      include: [SaaSPlan],
    });
    if (subscription?.saasPlan && subscription.saasPlan.allowWhatsApp === false) {
      throw new BadRequestException(
        'WhatsApp Broadcast access is disabled on your current plan (Starter / Basic). Please upgrade to Standard, Growth, or Elite.',
      );
    }

    const { templateId, customVariables, filters, studentIds } = data;
    const { branchId, shiftId, status, days } = filters || {};

    const profileWhere: any = { workspaceId, status: 'APPROVED' };
    if (branchId) profileWhere.branchId = branchId;
    if (studentIds && studentIds.length > 0) {
      profileWhere.id = studentIds;
    }

    const includeList: any[] = [
      {
        model: User,
        required: true,
      },
    ];

    if (shiftId) {
      includeList.push({
        model: SeatAllocation,
        where: { shiftId, isActive: true },
        required: true,
      });
    }

    // Include subscriptions and allocations to filter dynamically if status is set
    includeList.push({
      model: StudentSubscription,
      required: false,
      include: [{ model: SubscriptionPlan, as: 'plan' }],
    });
    includeList.push({
      model: SeatAllocation,
      required: false,
      include: [{ model: Seat }],
    });

    let students = await StudentProfile.findAll({
      where: profileWhere,
      include: includeList,
    });

    // Filter in-memory by status if provided
    if (status && status !== 'ALL') {
      const expirationDays = Number(days) > 0 ? Number(days) : 7;
      students = students.filter((student: any) => {
        if (status === 'ACTIVE') {
          return (
            student.subscriptions &&
            student.subscriptions.some((s: any) => s.status === 'ACTIVE')
          );
        }
        if (status === 'EXPIRED') {
          const hasActive =
            student.subscriptions &&
            student.subscriptions.some((s: any) => s.status === 'ACTIVE');
          const hasExpired =
            student.subscriptions &&
            student.subscriptions.some((s: any) => s.status === 'EXPIRED');
          return !hasActive && hasExpired;
        }
        if (status === 'EXPIRING_SOON') {
          const today = new Date();
          today.setHours(0, 0, 0, 0);
          const targetLimit = new Date(today);
          targetLimit.setDate(today.getDate() + expirationDays);
          
          const subExpiring = student.subscriptions &&
            student.subscriptions.some((s: any) => {
              if (s.status !== 'ACTIVE' && s.status !== undefined) return false;
              if (!s.endDate) return false;
              const endDate = new Date(s.endDate);
              return endDate >= today && endDate <= targetLimit;
            });
            
          const allocExpiring = student.allocations &&
            student.allocations.some((a: any) => {
              if (!a.isActive || !a.endDate) return false;
              const endDate = new Date(a.endDate);
              return endDate >= today && endDate <= targetLimit;
            });

          return subExpiring || allocExpiring;
        }
        if (status === 'HAS_DUES') {
          return Number(student.dueAmount) > 0;
        }
        if (status === 'NO_SEAT') {
          const hasActiveSeat =
            student.allocations && student.allocations.some((a: any) => a.isActive);
          return !hasActiveSeat;
        }
        return true;
      });
    }

    const templates = await this.getTemplates(workspaceId);
    const template = templates.find((t) => t.id === templateId);
    const templateText = template ? template.text : 'Broadcast message';

    const logs: any[] = [];
    for (const student of students) {
      const recipient = student.contactMobile || 'Unknown';
      let message = templateText.replace(
        /\{\{studentName\}\}/g,
        student.displayName || student.user?.name || 'Student',
      );

      // 1. Dynamic Fee Amount
      let studentAmount = customVariables?.amount || '';
      if (student.dueAmount !== undefined && Number(student.dueAmount) > 0) {
        studentAmount = String(Number(student.dueAmount));
      } else if ((student.subscriptions?.[0] as any)?.plan?.price) {
        studentAmount = String(Number((student.subscriptions[0] as any).plan.price));
      }

      // 2. Dynamic Expiry / Due Date
      let studentDueDate = customVariables?.dueDate || customVariables?.endDate || '';
      const activeAlloc = student.allocations?.find((a: any) => a.isActive && a.endDate);
      const activeSub = student.subscriptions?.find((s: any) => s.endDate);
      const targetDate = activeAlloc?.endDate || activeSub?.endDate;
      if (targetDate) {
        const d = new Date(targetDate);
        if (!isNaN(d.getTime())) {
          studentDueDate = d.toLocaleDateString('en-IN', {
            day: 'numeric',
            month: 'short',
            year: 'numeric'
          });
        }
      }

      // 3. Dynamic Seat Number
      const seatNum = (student.allocations?.find((a: any) => a.isActive) as any)?.seat?.number || customVariables?.seatNumber || '';

      message = message.replace(/\{\{amount\}\}/g, studentAmount);
      message = message.replace(/\{\{dueDate\}\}/g, studentDueDate);
      message = message.replace(/\{\{endDate\}\}/g, studentDueDate);
      message = message.replace(/\{\{seatNumber\}\}/g, seatNum);

      if (customVariables) {
        Object.keys(customVariables).forEach((key) => {
          if (!['amount', 'dueDate', 'endDate', 'seatNumber', 'studentName'].includes(key)) {
            message = message.replace(new RegExp('\\{\\{\\s*' + key + '\\s*\\}\\}', 'g'), customVariables[key]);
          }
        });
      }

      logs.push({
        workspaceId,
        recipient,
        message,
        status: 'SENT',
        sentAt: new Date().toISOString(),
      });
    }

    return {
      sentCount: logs.filter((l) => l.status === 'SENT').length,
      logs,
    };
  }
  async getLogs(_workspaceId: string) {
    return [];
  }
}
