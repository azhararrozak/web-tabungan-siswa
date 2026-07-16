export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { db } from "@/db";
import { student } from "@/db/schema";
import { eq } from "drizzle-orm";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const studentData = await db.query.student.findFirst({
      where: eq(student.id, id),
      with: {
        class: {
          with: {
            teacher: {
              columns: {
                id: true,
                name: true,
              },
            },
          },
        },
        transactions: {
          orderBy: (transactions, { desc }) => [desc(transactions.date)],
        },
      },
    });

    if (!studentData) {
      return NextResponse.json({ error: "Student not found" }, { status: 404 });
    }

    // Check authorization
    if (
      session.user.role !== "admin" &&
      studentData.class.teacherId !== session.user.id
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    // Calculate balance
    const balance = studentData.transactions.reduce((acc, t) => {
      return t.type === "deposit" ? acc + t.amount : acc - t.amount;
    }, 0);

    return NextResponse.json({
      student: {
        ...studentData,
        balance,
      },
    });
  } catch (error) {
    console.error("Error fetching student:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
