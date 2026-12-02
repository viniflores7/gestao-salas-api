import { HttpError } from '../../../common/errors/http-error.ts';
import type { CreateRoomInput, Room, UpdateRoomInput } from '../models/room.ts';
import type { RoomsRepository } from '../repositories/rooms.repository.ts';

function roomNotFound(id: string) {
  return new HttpError(404, `Room ${id} not found`);
}

export function createRoomsService(repository: RoomsRepository) {
  async function ensureNameIsAvailable(name: string, currentRoomId?: string) {
    const existing = await repository.findByName(name);
    if (existing && existing.id !== currentRoomId) {
      throw new HttpError(409, `A room named "${name}" already exists`);
    }
  }

  return {
    list(): Promise<Room[]> {
      return repository.findAll();
    },

    async getById(id: string): Promise<Room> {
      const room = await repository.findById(id);
      if (!room) throw roomNotFound(id);
      return room;
    },

    async create(input: CreateRoomInput): Promise<Room> {
      await ensureNameIsAvailable(input.name);
      return repository.create(input);
    },

    async update(id: string, input: UpdateRoomInput): Promise<Room> {
      if (input.name !== undefined) await ensureNameIsAvailable(input.name, id);
      const room = await repository.update(id, input);
      if (!room) throw roomNotFound(id);
      return room;
    },

    async remove(id: string): Promise<void> {
      const removed = await repository.remove(id);
      if (!removed) throw roomNotFound(id);
    },
  };
}

export type RoomsService = ReturnType<typeof createRoomsService>;
