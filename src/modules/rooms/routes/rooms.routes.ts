import { Router } from 'express';
import { pool } from '../../../database/pool.ts';
import { createRoomsController } from '../controllers/rooms.controller.ts';
import { createRoomsRepository } from '../repositories/rooms.repository.ts';
import { createRoomsService } from '../services/rooms.service.ts';

const controller = createRoomsController(
  createRoomsService(createRoomsRepository(pool)),
);

export const roomsRouter = Router();

roomsRouter.get('/', controller.list);
roomsRouter.get('/:id', controller.getById);
roomsRouter.post('/', controller.create);
roomsRouter.patch('/:id', controller.update);
roomsRouter.delete('/:id', controller.remove);
