// The Classroom page of an assignment, built from Classroom's own ids. Classroom
// addresses are /c/<course id>/a/<assignment id>/details with each id written
// as URL-safe base64 (no padding).
const b64 = (id: string) => Buffer.from(id).toString("base64url");

export function classroomWorkUrl(courseId: string, workId: string): string {
  return `https://classroom.google.com/c/${b64(courseId)}/a/${b64(workId)}/details`;
}
