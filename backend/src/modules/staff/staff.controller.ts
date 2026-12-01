import { Request, Response, NextFunction } from 'express';
import { staffService } from './staff.service.js';
import { sendCreated, sendSuccess } from '../../utils/response.js';
import { UnauthorizedError } from '../../utils/errors.js';
import { paramToString } from '../../utils/params.js';

export class StaffController {
  async listStaff(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const staff = await staffService.listStaff();
      sendSuccess(res, staff);
    } catch (error) {
      next(error);
    }
  }

  async createStaff(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      const created = await staffService.createStaff(req.user.id, req.body);
      sendCreated(res, created, 'Staff account created successfully');
    } catch (error) {
      next(error);
    }
  }

  async updateStaff(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      const id = paramToString(req.params.id);
      const updated = await staffService.updateStaff(req.user.id, id, req.body);
      sendSuccess(res, updated, 'Staff account updated successfully');
    } catch (error) {
      next(error);
    }
  }

  async listAuditLogs(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const page = req.query.page ? parseInt(String(req.query.page), 10) : 1;
      const limit = req.query.limit ? parseInt(String(req.query.limit), 10) : 25;
      const entity = req.query.entity ? String(req.query.entity) : undefined;
      const action = req.query.action ? String(req.query.action) : undefined;
      const userId = req.query.userId ? String(req.query.userId) : undefined;

      const result = await staffService.listAuditLogs({ page, limit, entity, action, userId });
      sendSuccess(res, result.logs, undefined, 200, result.pagination);
    } catch (error) {
      next(error);
    }
  }
}

export const staffController = new StaffController();
