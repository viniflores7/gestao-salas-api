import type { Request, Response } from 'express';
import { validateOrThrow } from '../../../common/validation/validate.ts';
import type { RoomsService } from '../services/rooms.service.ts';
import {
  validateCreateRoom,
  validateRoomId,
  validateUpdateRoom,
} from '../validators/room.validators.ts';

export function createRoomsController(service: RoomsService) {
  return {
    async list(_req: Request, res: Response) {
      res.json(await service.list());
    },

    async getById(req: Request, res: Response) {
      const id = validateOrThrow(validateRoomId, req.params.id);
      res.json(await service.getById(id));
    },

    async create(req: Request, res: Response) {
      const input = validateOrThrow(validateCreateRoom, req.body);
      const room = await service.create(input);
      res.status(201).location(`${req.baseUrl}/${room.id}`).json(room);
    },

    async update(req: Request, res: Response) {
      const id = validateOrThrow(validateRoomId, req.params.id);
      const input = validateOrThrow(validateUpdateRoom, req.body);
      res.json(await service.update(id, input));
    },

    async remove(req: Request, res: Response) {
      const id = validateOrThrow(validateRoomId, req.params.id);
      await service.remove(id);
      res.status(204).end();
    },
  };
}
