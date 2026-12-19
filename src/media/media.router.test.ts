import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { app } from "../app.ts";
import { prisma } from "../db/prisma.ts";

// An agent keeps the session cookie between requests, like a browser.
let agent = request.agent(app);

beforeEach(async () => {
  // Sessions and media items are deleted together with their user.
  await prisma.user.deleteMany();

  agent = request.agent(app);
  await agent
    .post("/auth/register")
    .send({ email: "user@example.com", password: "password123" });
});

const titles = (res: { body: { items: { title: string }[] } }) =>
  res.body.items.map((item) => item.title);

describe("POST /media", () => {
  it("creates an item with the planned status by default", async () => {
    const res = await agent
      .post("/media")
      .send({ title: "Dune", type: "book" });

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      title: "Dune",
      type: "book",
      status: "planned",
      rating: null,
      completedAt: null,
    });
  });

  it("sets the completion date when creating a completed item", async () => {
    await agent
      .post("/media")
      .send({ title: "Dune", type: "book", status: "completed", rating: 5 });

    const item = await prisma.mediaItem.findFirstOrThrow();
    expect(item.completedAt).toBeInstanceOf(Date);
  });

  it("rejects an item without a title", async () => {
    const res = await agent.post("/media").send({ type: "book" });

    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty("errors.title");
  });
});

describe("GET /media/:id", () => {
  it("returns an item by id", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.get(`/media/${item.id}`);

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ id: item.id, title: "Dune" });
  });

  it("returns 404 for an item that does not exist", async () => {
    const res = await agent.get("/media/999999");

    expect(res.status).toBe(404);
  });
});

describe("PATCH /media/:id", () => {
  it("updates the title of an item", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent
      .patch(`/media/${item.id}`)
      .send({ title: "Dune Messiah" });

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ title: "Dune Messiah", type: "book" });
  });

  it("rejects an empty update", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.patch(`/media/${item.id}`).send({});

    expect(res.status).toBe(400);
  });
});

describe("DELETE /media/:id", () => {
  it("deletes an item", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.delete(`/media/${item.id}`);

    expect(res.status).toBe(204);
    expect(await prisma.mediaItem.count()).toBe(0);
  });
});

describe("GET /media", () => {
  it("returns 401 without a session", async () => {
    const res = await request(app).get("/media");

    expect(res.status).toBe(401);
  });

  it("lists the newest items first by default", async () => {
    await agent.post("/media").send({ title: "First", type: "book" });
    await agent.post("/media").send({ title: "Second", type: "book" });
    await agent.post("/media").send({ title: "Third", type: "book" });

    const res = await agent.get("/media");

    expect(res.body).toMatchObject({
      items: [{ title: "Third" }, { title: "Second" }, { title: "First" }],
    });
  });

  it("filters items by status", async () => {
    await agent
      .post("/media")
      .send({ title: "Dune", type: "book", status: "completed" });
    await agent
      .post("/media")
      .send({ title: "Hades", type: "game", status: "planned" });

    const res = await agent.get("/media?status=completed");

    expect(res.body).toMatchObject({
      items: [{ title: "Dune" }],
      totalItems: 1,
    });
  });

  it("returns the requested page with the totals", async () => {
    await agent.post("/media").send({ title: "First", type: "book" });
    await agent.post("/media").send({ title: "Second", type: "book" });
    await agent.post("/media").send({ title: "Third", type: "book" });

    const res = await agent.get("/media?page=2&perPage=2");

    expect(res.body).toMatchObject({
      items: [{ title: "First" }],
      page: 2,
      perPage: 2,
      totalItems: 3,
      totalPages: 2,
    });
  });

  it("rejects an invalid page number", async () => {
    const res = await agent.get("/media?page=0");

    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty("errors.page");
  });
});

describe("GET /media?sort=rating", () => {
  // Created in this order, so ids grow from A to F.
  beforeEach(async () => {
    const items = [
      { title: "A", status: "completed", rating: 3 },
      { title: "B", status: "planned" },
      { title: "C", status: "completed", rating: 5 },
      { title: "D", status: "completed" },
      { title: "E", status: "completed", rating: 3 },
      { title: "F", status: "in_progress" },
    ];
    for (const item of items) {
      await agent.post("/media").send({ ...item, type: "book" });
    }
  });

  it("puts the highest rating first by default", async () => {
    const res = await agent.get("/media?sort=rating");

    expect(titles(res)).toEqual(["C", "A", "E", "B", "D", "F"]);
  });

  it("puts the lowest rating first with order=asc", async () => {
    const res = await agent.get("/media?sort=rating&order=asc");

    expect(titles(res)).toEqual(["A", "E", "C", "B", "D", "F"]);
  });

  it("combines with the status filter and the pages", async () => {
    const res = await agent.get(
      "/media?status=completed&sort=rating&page=2&perPage=2",
    );

    expect(titles(res)).toEqual(["E", "D"]);
    expect(res.body).toMatchObject({ totalItems: 4, totalPages: 2 });
  });

  it("returns an empty list when nothing matches", async () => {
    await prisma.mediaItem.deleteMany();

    const res = await agent.get("/media?sort=rating");

    expect(res.body).toMatchObject({ items: [], totalItems: 0 });
  });

  it.each(["sort=title", "sort=rating&order=up", "order=asc"])(
    "rejects %s",
    async (query) => {
      const res = await agent.get(`/media?${query}`);

      expect(res.status).toBe(400);
    },
  );
});

describe("another user's items", () => {
  beforeEach(async () => {
    const otherAgent = request.agent(app);
    await otherAgent
      .post("/auth/register")
      .send({ email: "other@example.com", password: "password123" });
    await otherAgent.post("/media").send({ title: "Hades", type: "game" });
  });

  it("returns 404 when reading another user's item", async () => {
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.get(`/media/${item.id}`);

    expect(res.status).toBe(404);
  });

  it("returns 404 and changes nothing when updating another user's item", async () => {
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.patch(`/media/${item.id}`).send({ title: "Mine" });

    expect(res.status).toBe(404);
    expect(await prisma.mediaItem.findFirstOrThrow()).toEqual(item);
  });

  it("returns 404 and keeps the item when deleting another user's item", async () => {
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.delete(`/media/${item.id}`);

    expect(res.status).toBe(404);
    expect(await prisma.mediaItem.count()).toBe(1);
  });

  it("lists only the user's own items", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });

    const res = await agent.get("/media");

    expect(res.body).toMatchObject({
      items: [{ title: "Dune" }],
      totalItems: 1,
    });
  });
});

describe("GET /media?type=", () => {
  // Created in this order, so ids grow from Dune to Ulysses.
  beforeEach(async () => {
    const items = [
      { title: "Dune", type: "book", status: "completed", rating: 4 },
      { title: "Alien", type: "movie" },
      { title: "Emma", type: "book", status: "completed", rating: 5 },
      { title: "Lost", type: "series" },
      { title: "Ulysses", type: "book" },
    ];
    for (const item of items) {
      await agent.post("/media").send(item);
    }
    const otherAgent = request.agent(app);
    await otherAgent
      .post("/auth/register")
      .send({ email: "other@example.com", password: "password123" });
    await otherAgent.post("/media").send({ title: "Odyssey", type: "book" });
  });

  it("lists only the user's own items of that type, with their totals", async () => {
    const res = await agent.get("/media?type=book");

    expect(res.status).toBe(200);
    expect(titles(res)).toEqual(["Ulysses", "Emma", "Dune"]);
    expect(res.body).toMatchObject({ totalItems: 3, totalPages: 1 });
  });

  it("lists all types without a type", async () => {
    const res = await agent.get("/media");

    expect(res.body).toMatchObject({ totalItems: 5 });
  });

  it("combines with the status filter, the rating order and the pages", async () => {
    const res = await agent.get(
      "/media?type=book&status=completed&sort=rating&order=asc&page=2&perPage=1",
    );

    expect(titles(res)).toEqual(["Emma"]);
    expect(res.body).toMatchObject({ totalItems: 2, totalPages: 2 });
  });

  it("returns an empty list when nothing matches", async () => {
    const res = await agent.get("/media?type=game");

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      items: [],
      totalItems: 0,
      totalPages: 0,
    });
  });

  it("lists an item under its new type after a change", async () => {
    const alien = await prisma.mediaItem.findFirstOrThrow({
      where: { title: "Alien" },
    });
    await agent.patch(`/media/${alien.id}`).send({ type: "game" });

    const res = await agent.get("/media?type=game");

    expect(titles(res)).toEqual(["Alien"]);
  });

  it.each(["type=comic", "type=", "type=Book", "type=book&type=movie"])(
    "rejects %s",
    async (query) => {
      const res = await agent.get(`/media?${query}`);

      expect(res.status).toBe(400);
      expect(res.body).toHaveProperty("errors.type");
    },
  );
});
