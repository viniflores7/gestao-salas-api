import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { createApp } from '../src/app.ts';
import { pool } from '../src/database/pool.ts';

const app = createApp();
const NAME_PREFIX = `E2E ${randomUUID()}`;

function uniqueName() {
  return `${NAME_PREFIX} ${randomUUID()}`;
}

async function createRoom(body: Record<string, unknown> = {}) {
  const response = await request(app)
    .post('/api/v1/rooms')
    .send({ name: uniqueName(), capacity: 20, ...body });
  expect(response.status).toBe(201);
  return response.body;
}

describe('rooms API', () => {
  afterAll(async () => {
    await pool.query('DELETE FROM rooms WHERE name LIKE $1', [
      `${NAME_PREFIX}%`,
    ]);
    await pool.end();
  });

  describe('POST /api/v1/rooms', () => {
    it('creates a room and points to it in the Location header', async () => {
      const name = uniqueName();

      const response = await request(app)
        .post('/api/v1/rooms')
        .send({ name, capacity: 35, location: 'Bloco C' });

      expect(response.status).toBe(201);
      expect(response.body).toEqual({
        id: expect.any(String),
        name,
        capacity: 35,
        location: 'Bloco C',
        description: null,
        active: true,
        createdById: null,
        createdAt: expect.any(String),
        updatedAt: expect.any(String),
      });
      expect(response.headers.location).toBe(
        `/api/v1/rooms/${response.body.id}`,
      );
    });

    it('rejects invalid data with the list of field errors', async () => {
      const response = await request(app)
        .post('/api/v1/rooms')
        .send({ name: '', capacity: -1 });

      expect(response.status).toBe(400);
      expect(response.body).toEqual({
        message: 'Invalid request data',
        errors: [
          { field: 'name', message: 'must be a non-empty string' },
          {
            field: 'capacity',
            message: 'must be an integer greater than zero',
          },
        ],
      });
    });

    it('rejects a name already used by another room, ignoring case', async () => {
      const room = await createRoom();

      const response = await request(app)
        .post('/api/v1/rooms')
        .send({ name: room.name.toUpperCase(), capacity: 5 });

      expect(response.status).toBe(409);
    });
  });

  describe('GET /api/v1/rooms', () => {
    it('lists the rooms', async () => {
      const room = await createRoom();

      const response = await request(app).get('/api/v1/rooms');

      expect(response.status).toBe(200);
      expect(response.body).toContainEqual(room);
    });
  });

  describe('GET /api/v1/rooms/:id', () => {
    it('returns the room', async () => {
      const room = await createRoom();

      const response = await request(app).get(`/api/v1/rooms/${room.id}`);

      expect(response.status).toBe(200);
      expect(response.body).toEqual(room);
    });

    it('answers 404 for an unknown id and 400 for an id that is not a UUID', async () => {
      const unknown = await request(app).get(`/api/v1/rooms/${randomUUID()}`);
      const invalid = await request(app).get('/api/v1/rooms/abc');

      expect(unknown.status).toBe(404);
      expect(invalid.status).toBe(400);
    });
  });

  describe('PATCH /api/v1/rooms/:id', () => {
    it('updates only the fields that were sent', async () => {
      const room = await createRoom({ capacity: 10, location: 'Bloco A' });

      const response = await request(app)
        .patch(`/api/v1/rooms/${room.id}`)
        .send({ capacity: 15, active: false });

      expect(response.status).toBe(200);
      expect(response.body).toMatchObject({
        name: room.name,
        capacity: 15,
        location: 'Bloco A',
        active: false,
      });
    });

    it('keeps the name when it is sent unchanged', async () => {
      const room = await createRoom();

      const response = await request(app)
        .patch(`/api/v1/rooms/${room.id}`)
        .send({ name: room.name });

      expect(response.status).toBe(200);
    });

    it('rejects renaming to the name of another room', async () => {
      const first = await createRoom();
      const second = await createRoom();

      const response = await request(app)
        .patch(`/api/v1/rooms/${second.id}`)
        .send({ name: first.name });

      expect(response.status).toBe(409);
    });

    it('answers 404 for an unknown room and 400 for an empty body', async () => {
      const room = await createRoom();

      const unknown = await request(app)
        .patch(`/api/v1/rooms/${randomUUID()}`)
        .send({ capacity: 3 });
      const empty = await request(app)
        .patch(`/api/v1/rooms/${room.id}`)
        .send({});

      expect(unknown.status).toBe(404);
      expect(empty.status).toBe(400);
    });
  });

  describe('DELETE /api/v1/rooms/:id', () => {
    it('removes the room', async () => {
      const room = await createRoom();

      const removed = await request(app).delete(`/api/v1/rooms/${room.id}`);
      const afterwards = await request(app).get(`/api/v1/rooms/${room.id}`);

      expect(removed.status).toBe(204);
      expect(afterwards.status).toBe(404);
    });

    it('answers 404 for an unknown room', async () => {
      const response = await request(app).delete(
        `/api/v1/rooms/${randomUUID()}`,
      );

      expect(response.status).toBe(404);
    });
  });
});
