import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { db } from "@/db";
import { classGroup, student } from "@/db/schema";
import { eq, sql } from "drizzle-orm";

export async function GET() {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Get all students based on user role
    let studentsData;
    if (session.user.role === "admin") {
      // Admin sees all students
      studentsData = await db
        .select({
          id: student.id,
          name: student.name,
          nis: student.nis,
          gender: student.gender,
          classId: student.classId,
          className: classGroup.name,
        })
        .from(student)
        .leftJoin(classGroup, eq(student.classId, classGroup.id))
        .orderBy(sql`${classGroup.name} ASC, ${student.name} ASC`);
    } else {
      // Teacher sees only their class students
      const teacherClasses = await db.query.classGroup.findMany({
        where: eq(classGroup.teacherId, session.user.id),
      });

      if (teacherClasses.length === 0) {
        return NextResponse.json({ students: [] });
      }

      const classIds = teacherClasses.map((c) => c.id);

      studentsData = await db
        .select({
          id: student.id,
          name: student.name,
          nis: student.nis,
          gender: student.gender,
          classId: student.classId,
          className: classGroup.name,
        })
        .from(student)
        .leftJoin(classGroup, eq(student.classId, classGroup.id))
        .where(sql`${student.classId} IN ${classIds}`)
        .orderBy(sql`${classGroup.name} ASC, ${student.name} ASC`);
    }

    // Get transaction summary for each student
    const studentsWithBalance = await Promise.all(
      studentsData.map(async (s) => {
        const transactions = await db.query.transaction.findMany({
          where: (transaction, { eq }) => eq(transaction.studentId, s.id),
        });

        const totalDeposit = transactions
          .filter((t) => t.type === "deposit")
          .reduce((acc, t) => acc + t.amount, 0);

        const totalWithdraw = transactions
          .filter((t) => t.type === "withdraw")
          .reduce((acc, t) => acc + t.amount, 0);

        const balance = totalDeposit - totalWithdraw;

        return {
          ...s,
          balance,
          totalDeposit,
          totalWithdraw,
          transactionCount: transactions.length,
        };
      }),
    );

    return NextResponse.json({ students: studentsWithBalance });
  } catch (error) {
    console.error("Error fetching recap data:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
