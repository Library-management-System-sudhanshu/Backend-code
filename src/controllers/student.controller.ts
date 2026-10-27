import { Request, Response, NextFunction } from 'express';
import { StudentService } from '../services/student.service';

import { assertResourceAccess } from '../middlewares/tenant.middleware';
import { AuthenticatedRequest } from '../middlewares/auth.middleware';
import { StudentProfile } from '../models/student-profile.model';
import {
  NotFoundException,
  ForbiddenException,
} from '../middlewares/error.middleware';

const studentService = new StudentService();

export class StudentController {
  // Public Admission Form
  async selfRegister(
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const result = await studentService.registerStudent(req.body, true);
      res.status(201).json(result);
    } catch (error) {
      next(error);
    }
  }

  // Authenticated endpoints below
  async listStudents(
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      // req.query is already populated with workspaceId by tenantIsolation middleware if they are not SUPER_ADMIN
      const workspaceId = req.query.workspaceId as string;
      const result = await studentService.listStudents(workspaceId, req.query);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  }

  async getStudentById(
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const result = await studentService.getStudentById(
        req.params.id as string,
      );
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  }

  async getStudentByUserId(
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const profile = await StudentProfile.findOne({
        where: {
          userId: req.params.userId,
          workspaceId: (req as AuthenticatedRequest).user!.workspaceId,
        },
      });
      if (!profile) throw new NotFoundException('Student profile not found');
      await assertResourceAccess(
        req as AuthenticatedRequest,
        'student',
        profile.id,
      );
      const result = await studentService.getStudentByUserId(
        req.params.userId as string,
        (req as AuthenticatedRequest).user!.workspaceId,
      );
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  }

  async createStudent(
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      // req.body already has workspaceId populated by tenantIsolation middleware
      const result = await studentService.registerStudent(req.body, false);
      res.status(201).json(result);
    } catch (error) {
      next(error);
    }
  }

  async updateStudent(
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const actor = (req as AuthenticatedRequest).user!;
      if (
        actor.role === 'STUDENT' &&
        ['status', 'branchId', 'joiningDate', 'dueAmount'].some(
          (key) => req.body[key] !== undefined,
        )
      ) {
        throw new ForbiddenException(
          'Students cannot change enrollment status, branch, due amount, or joining date',
        );
      }
      if (req.body.password !== undefined && String(req.body.password).trim() !== '') {
        if (!['SUPER_ADMIN', 'OWNER', 'MANAGER'].includes(actor.role)) {
          throw new ForbiddenException(
            'Only administrators can reset or change a student password',
          );
        }
      }
      const result = await studentService.updateStudent(
        req.params.id as string,
        req.body,
        undefined,
        actor,
      );
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  }

  async updateStatus(
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const result = await studentService.updateStatus(
        req.params.id as string,
        req.body.status,
      );
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  }

  async deleteStudent(
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const result = await studentService.deleteStudent(
        req.params.id as string,
      );
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  }

  async clearDues(
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { amount, method } = req.body;
      const result = await studentService.clearDues(
        req.params.id as string,
        amount,
        method,
      );
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  }
}
