import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  as,
  asAdmin,
  bool,
  connect,
  count,
  createSchoolB,
  type Db,
  demo,
  expectRejects,
  inTx,
} from "./harness";

let db: Db;
beforeAll(async () => {
  db = await connect();
});
afterAll(async () => {
  await db.end();
});

const place = "select public.place_learners($1::uuid[], $2)";
const sees = (id: string) => count(db, "select 1 from profiles where id = $1", [id]);
const classesOf = async (id: string) =>
  (
    await db.query<{ class_id: string }>(
      "select class_id from enrolments where student_id = $1 and status = 'active'",
      [id],
    )
  ).rows.map((r) => r.class_id);

/** A learner with no school or class yet, as the app makes them, with some results. */
async function newLearner() {
  await asAdmin(db);
  await db.query(
    `insert into schools (code, name_en, name_ar, status)
     values ('GENERAL', 'General', 'عام', 'archived') on conflict (code) do nothing`,
  );
  const id = randomUUID();
  await db.query("insert into auth.users (id, email) values ($1, $2)", [
    id,
    `t${id.slice(0, 8)}@id.students.local`,
  ]);
  await db.query(
    `insert into profiles (id, school_id, kind, username, full_name)
     select $1, s.id, 'student', $2, 'New Learner' from schools s where s.code = 'GENERAL'`,
    [id, `t${id.slice(0, 8)}`],
  );
  await db.query(
    `insert into user_roles (user_id, role_id, scope_type)
     select $1, id, 'self' from roles where key = 'student'`,
    [id],
  );
  await db.query(
    `insert into streaks (student_id, school_id) select id, school_id from profiles where id = $1`,
    [id],
  );
  return id;
}

describe("only the Owner builds classes and moves learners", () => {
  it("no school role may build, change or empty a class any more", () =>
    inTx(db, async () => {
      await asAdmin(db);
      expect(
        await count(
          db,
          `select 1 from role_permissions rp join roles r on r.id = rp.role_id
           where rp.permission_key in ('classes:manage', 'classes:remove') and r.key <> 'owner'`,
        ),
      ).toBe(0);
      for (const who of [demo.principal, demo.vp, demo.teacher, demo.student1]) {
        await as(db, who);
        await expectRejects(db, place, [[demo.student1], demo.class4B], /forbidden/);
        await expectRejects(
          db,
          "select public.remove_from_class($1, $2)",
          [demo.class4A, demo.student1],
          /forbidden/,
        );
        await expectRejects(db, "select public.remove_class($1)", [demo.class4A], /forbidden/);
        await expectRejects(
          db,
          "insert into classes (school_id, grade_id, year_id, code) values ($1, $2, $3, 'ZZ')",
          [demo.school, demo.grade4, demo.year],
          /row-level security/,
        );
      }
      // They still teach: the teacher sees the class and its students.
      await as(db, demo.teacher);
      expect(await sees(demo.student1)).toBe(1);
      expect(
        await bool(db, "public.auth_can('lessons:assign', $1, $2)", [demo.school, demo.class4A]),
      ).toBe(true);
    }));

  it("the Owner puts a learner in a class: its teacher sees them, and results come along", () =>
    inTx(db, async () => {
      const learner = await newLearner();
      await as(db, demo.teacher);
      expect(await sees(learner)).toBe(0);
      await as(db, demo.owner);
      await db.query(place, [[learner], demo.class4A]);
      expect(await classesOf(learner)).toEqual([demo.class4A]);
      await as(db, demo.teacher);
      expect(await sees(learner)).toBe(1);
      await asAdmin(db);
      for (const table of ["streaks where student_id", "user_roles where user_id"])
        expect(
          await count(db, `select 1 from ${table} = $1 and school_id = $2`, [learner, demo.school]),
          table,
        ).toBe(1);
      expect(
        await count(
          db,
          "select 1 from audit_log where action = 'learner.place' and target_id = $1",
          [learner],
        ),
      ).toBe(1);

      // To a class of another school: the first teacher no longer sees them.
      const b = await createSchoolB(db);
      await as(db, demo.owner);
      await db.query(place, [[learner], b.class]);
      expect(await classesOf(learner)).toEqual([b.class]);
      await as(db, demo.teacher);
      expect(await sees(learner)).toBe(0);
      await as(db, b.teacher);
      expect(await sees(learner)).toBe(1);

      // Out of the class: the Owner's alone again.
      await as(db, demo.owner);
      await db.query(place, [[learner], null]);
      expect(await classesOf(learner)).toEqual([]);
      await as(db, b.teacher);
      expect(await sees(learner)).toBe(0);
      await as(db, demo.principal);
      expect(await sees(learner)).toBe(0);
    }));

  it("an older school-code card changes class inside its school only, all or nobody", () =>
    inTx(db, async () => {
      const learner = await newLearner();
      const b = await createSchoolB(db);
      await as(db, demo.owner);
      await expectRejects(db, place, [[learner, demo.student1], b.class], /school code/);
      expect(await classesOf(learner)).toEqual([]);
      await db.query(place, [[demo.student1], demo.class4B]);
      expect(await classesOf(demo.student1)).toEqual([demo.class4B]);
      await db.query(place, [[demo.student1], null]);
      expect(await classesOf(demo.student1)).toEqual([]);
      expect(
        await count(db, "select 1 from profiles where id = $1 and school_id = $2", [
          demo.student1,
          demo.school,
        ]),
      ).toBe(1);
    }));

  it("moves learners only, and a school still can't be changed any other way", () =>
    inTx(db, async () => {
      const b = await createSchoolB(db);
      await as(db, demo.owner);
      await expectRejects(db, place, [[demo.teacher], demo.class4B], /not an active learner/);
      await expectRejects(db, place, [[], demo.class4B], /1 to 200/);
      await expectRejects(db, place, [[demo.student1], randomUUID()], /no such class/);
      await expectRejects(
        db,
        "update profiles set school_id = $1 where id = $2",
        [b.school, demo.student1],
        /cannot be changed/,
      );
    }));
});
