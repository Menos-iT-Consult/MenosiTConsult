import { NextResponse } from 'next/server';

const academy = require('../../../../backend/academy-db');
const auth = require('../../../../lib/academy-auth');
const staffAuth = require('../../../../lib/academy-staff');
const { issueStudentSessionTuitionInvoice } = require('../../../../lib/academy-invoice-billing');
const { sendStudentNotification } = require('../../../../lib/academy-notifications');
const { noDbErrorResponse } = require('../../../../lib/api-helpers');
const {
  isStudentEligibleForCourse,
  getCurrentCourseSession,
} = require('../../../../lib/academy-enrollment');

async function activeStudent(request) {
  const studentId = auth.getStudentId(request);
  if (!studentId) return null;
  const student = await academy.getStudent(studentId);
  return student && student.status === 'active' ? student : null;
}

async function enrollStudent(student, body) {
  const courseId = typeof body?.courseId === 'string' ? body.courseId.trim() : '';
  if (!courseId || courseId.length > 200) {
    return NextResponse.json({ error: 'Choose a valid course to enroll in.' }, { status: 400 });
  }
  if (!student.programId) {
    return NextResponse.json({ error: 'Your student account is not assigned to a program.' }, { status: 409 });
  }

  const [programCourses, sessions] = await Promise.all([
    academy.listCourses({ programId: student.programId }),
    academy.listSessions({ currentOnly: true }),
  ]);
  const course = programCourses.find((item) => item.id === courseId);
  if (!isStudentEligibleForCourse(student, course)) {
    return NextResponse.json({ error: 'This course is not available for your program.' }, { status: 404 });
  }
  const session = getCurrentCourseSession(sessions);
  if (!session) {
    return NextResponse.json(
      { error: 'There is no current Academy session available for enrollment. Please contact the Academy administrator.' },
      { status: 409 }
    );
  }

  const { rows: existingRows } = await academy.q(
    `SELECT * FROM academy_enrollments
      WHERE student_id = $1 AND course_id = $2 AND session_id = $3`,
    [student.id, course.id, session.id]
  );
  let enrollment = existingRows[0] || null;
  let created = false;
  let sendConfirmation = false;

  if (enrollment && ['enrolled', 'active'].includes(enrollment.status)) {
    const tuitionInvoice = await issueStudentSessionTuitionInvoice(academy, student, session);
    return NextResponse.json({ ...enrollment, tuitionInvoice: tuitionInvoice.status });
  }
  if (enrollment) {
    enrollment = await academy.updateEnrollment(enrollment.id, { status: 'enrolled' });
    sendConfirmation = true;
  } else {
    try {
      enrollment = await academy.createEnrollment({
        studentId: student.id,
        courseId: course.id,
        sessionId: session.id,
      });
      created = true;
      sendConfirmation = true;
    } catch (error) {
      if (error.code !== '23505') throw error;
      const { rows } = await academy.q(
        `SELECT * FROM academy_enrollments
          WHERE student_id = $1 AND course_id = $2 AND session_id = $3`,
        [student.id, course.id, session.id]
      );
      if (!rows[0]) throw error;
      return NextResponse.json(rows[0]);
    }
  }

  const notifications = sendConfirmation
    ? await sendStudentNotification(student, {
        type: 'course_enrollment',
        subject: `Course enrollment confirmed: ${course.title}`,
        message: `You have been enrolled in ${course.title} for ${session.name}. Sign in to the MITA Academy portal to start your course.`,
        channels: ['email'],
      })
    : null;
  const tuitionInvoice = await issueStudentSessionTuitionInvoice(academy, student, session);
  return NextResponse.json(
      { ...enrollment, notifications, tuitionInvoice: tuitionInvoice.status },
    { status: created ? 201 : 200 }
  );
}

export async function GET(request) {
  try {
    const courseId = new URL(request.url).searchParams.get('course_id');
    if (auth.getStaffId(request)) {
      const gate = await staffAuth.requireInstructor(request);
      if (gate.error) return NextResponse.json({ error: gate.error }, { status: gate.status });
      if (courseId) {
        const courseGate = await staffAuth.requireAssignedCourse(request, courseId);
        if (courseGate.error) {
          return NextResponse.json({ error: courseGate.error }, { status: courseGate.status });
        }
        return NextResponse.json(await academy.listInstructorRoster(courseId, gate.staff.id));
      }
      const courses = await academy.listCourses({ instructorStaffId: gate.staff.id });
      const rosters = await Promise.all(
        courses.map((course) => academy.listInstructorRoster(course.id, gate.staff.id))
      );
      return NextResponse.json(rosters.flat());
    }

    const student = await activeStudent(request);
    if (!student) return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });
    const { rows } = await academy.q(
      `SELECT * FROM academy_enrollments
        WHERE student_id = $1 AND status IN ('enrolled', 'active')
        ORDER BY created_at DESC`,
      [student.id]
    );
    return NextResponse.json(courseId ? rows.filter((row) => row.course_id === courseId) : rows);
  } catch (err) {
    const noDb = noDbErrorResponse(err);
    if (noDb) return noDb;
    console.error('Academy enrollments error:', err);
    return NextResponse.json({ error: 'Could not load enrollments.' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const currentStudent = await activeStudent(request);
    if (currentStudent) {
      const body = await request.json().catch(() => null);
      return await enrollStudent(currentStudent, body);
    }

    const gate = await staffAuth.requireAdministrator(request);
    if (gate.error) return NextResponse.json({ error: gate.error }, { status: gate.status });
    const body = await request.json().catch(() => ({}));
    if (!body.studentId || !body.courseId || !body.sessionId) {
      return NextResponse.json({ error: 'Student, course, and session are required.' }, { status: 400 });
    }
    const enrollment = await academy.createEnrollment({
      studentId: body.studentId,
      courseId: body.courseId,
      sessionId: body.sessionId,
      status: body.status,
    });
    const [student, course, sessions] = await Promise.all([
      academy.getStudent(body.studentId),
      academy.getCourse(body.courseId),
      academy.listSessions(),
    ]);
    const session = sessions.find((item) => item.id === body.sessionId);
    const tuitionInvoice = student && session?.is_current === true &&
      ['enrolled', 'active'].includes(enrollment.status)
      ? await issueStudentSessionTuitionInvoice(academy, student, session, gate.staff.id)
      : null;
    const title = course?.title || 'a course';
    const sessionName = session?.name || 'your Academy session';
    const notifications = student
      ? await sendStudentNotification(student, {
          type: 'course_enrollment',
          subject: `Course enrollment confirmed: ${title}`,
          message: `You have been enrolled in ${title} for ${sessionName}. Sign in to the MITA Academy portal to view your course.`,
          channels: ['email'],
        })
      : null;
    return NextResponse.json({
      ...enrollment,
      notifications,
      tuitionInvoice: tuitionInvoice?.status || null,
    }, { status: 201 });
  } catch (err) {
    const noDb = noDbErrorResponse(err);
    if (noDb) return noDb;
    console.error('Academy enrollment create error:', err);
    return NextResponse.json({ error: 'Could not create enrollment.' }, { status: 500 });
  }
}
