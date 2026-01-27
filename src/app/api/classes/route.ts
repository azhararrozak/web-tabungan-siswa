import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { db } from "@/db";
import { classGroup } from "@/db/schema";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";

export async function GET() {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    let classes;
    if (session.user.role === "admin") {
      // Admin sees all classes
      classes = await db.query.classGroup.findMany({
        with: {
          teacher: {
            columns: {
              id: true,
              name: true,
              email: true,
            },
          },
        },
        orderBy: (classes, { asc }) => [asc(classes.name)],
      });
    } else {
      // Any user (including those with role='user') sees classes where they are assigned as teacher
      // This allows teachers to see their classes even if their role is not explicitly 'teacher'
      classes = await db.query.classGroup.findMany({
        where: eq(classGroup.teacherId, session.user.id),
        with: {
          teacher: {
            columns: {
              id: true,
              name: true,
              email: true,
            },
          },
        },
        orderBy: (classes, { asc }) => [asc(classes.name)],
      });
    }

    return NextResponse.json({ classes });
  } catch (error) {
    console.error("Error fetching classes:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const session = await getSession();
    if (!session || session.user.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await request.json();
    const { name, teacherId } = body;

    if (!name) {
      return NextResponse.json({ error: "Name is required" }, { status: 400 });
    }

    const newClass = await db
      .insert(classGroup)
      .values({
        id: crypto.randomUUID(),
        name,
        teacherId: teacherId || null,
      })
      .returning();

    // Revalidate both admin and dashboard pages
    revalidatePath("/admin/classes");
    revalidatePath("/dashboard");

    return NextResponse.json({ class: newClass[0] }, { status: 201 });
  } catch (error) {
    console.error("Error creating class:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
