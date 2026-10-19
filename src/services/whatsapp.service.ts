import { workspaceAccess } from './workspace-access.service';
import { WhatsAppLog } from '../models/whatsapp-log.model';
import { StudentProfile } from '../models/student-profile.model';
import { User } from '../models/user.model';
import { SeatAllocation } from '../models/seat-allocation.model';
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

    const isSent = await this.dispatchToWaha(recipient, message);

    const log = await WhatsAppLog.create({
      workspaceId,
      recipient,
      message,
      status: isSent ? 'SENT' : 'FAILED',
    } as any);

    return log;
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
    const { branchId, shiftId, status } = filters || {};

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
    });
    includeList.push({
      model: SeatAllocation,
      required: false,
    });

    let students = await StudentProfile.findAll({
      where: profileWhere,
      include: includeList,
    });

    // Filter in-memory by status if provided
    if (status && status !== 'ALL') {
      students = students.filter((student) => {
        if (status === 'ACTIVE') {
          return (
            student.subscriptions &&
            student.subscriptions.some((s) => s.status === 'ACTIVE')
          );
        }
        if (status === 'EXPIRED') {
          const hasActive =
            student.subscriptions &&
            student.subscriptions.some((s) => s.status === 'ACTIVE');
          const hasExpired =
            student.subscriptions &&
            student.subscriptions.some((s) => s.status === 'EXPIRED');
          return !hasActive && hasExpired;
        }
        if (status === 'EXPIRING_SOON') {
          const today = new Date();
          today.setHours(0, 0, 0, 0);
          const sevenDaysLater = new Date(today);
          sevenDaysLater.setDate(today.getDate() + 7);
          return (
            student.subscriptions &&
            student.subscriptions.some((s) => {
              if (s.status !== 'ACTIVE') return false;
              const endDate = new Date(s.endDate);
              return endDate >= today && endDate <= sevenDaysLater;
            })
          );
        }
        if (status === 'NO_SEAT') {
          const hasActiveSeat =
            student.allocations && student.allocations.some((a) => a.isActive);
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
        '{{studentName}}',
        student.displayName,
      );

      if (customVariables) {
        Object.keys(customVariables).forEach((key) => {
          message = message.replace(`{{${key}}}`, customVariables[key]);
        });
      }

      const isSent = await this.dispatchToWaha(recipient, message);

      const log = await WhatsAppLog.create({
        workspaceId,
        recipient,
        message,
        status: isSent ? 'SENT' : 'FAILED',
      } as any);

      logs.push(log);
    }

    return {
      sentCount: logs.filter((l) => l.status === 'SENT').length,
      logs,
    };
  }

  async getLogs(workspaceId: string) {
    return WhatsAppLog.findAll({
      where: { workspaceId },
      order: [['sentAt', 'DESC']],
    });
  }

  private async dispatchToWaha(
    recipient: string,
    message: string,
  ): Promise<boolean> {
    const wahaUrl = process.env.WAHA_URL;
    const apiKey = process.env.WAHA_API_KEY;
    const session = process.env.WAHA_SESSION || 'default';

    if (!wahaUrl) {
      console.log(
        `[WhatsApp Simulator (Fallback)] Sending message to ${recipient}: "${message}"`,
      );
      return true;
    }

    // Sanitize recipient number to digits only
    const sanitizedRecipient = recipient.replace(/\D/g, '');
    if (!sanitizedRecipient) {
      console.error(
        '[WhatsApp Service Error] Recipient number contains no digits:',
        recipient,
      );
      return false;
    }

    // WAHA expects the chatId format to be {phone_number}@c.us
    const chatId = `${sanitizedRecipient}@c.us`;

    try {
      const url = `${wahaUrl}/api/sendText`;
      const headers: any = {
        'Content-Type': 'application/json',
      };

      if (apiKey) {
        headers['X-Api-Key'] = apiKey;
      }

      console.log(
        `[WhatsApp API Call] Sending to ${chatId} via WAHA at ${url}...`,
      );

      const response = await fetch(url, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          session,
          chatId,
          text: message,
        }),
      });

      const responseData = (await response.json()) as any;

      if (!response.ok) {
        console.error(
          '[WhatsApp Service Error] WAHA API Error Response:',
          responseData,
        );
        return false;
      }

      console.log(
        `[WhatsApp Service Success] Message sent successfully to ${chatId}. Message ID: ${responseData?.id}`,
      );
      return true;
    } catch (error) {
      console.error('[WhatsApp Service Error] Failed to call WAHA API:', error);
      return false;
    }
  }
}
