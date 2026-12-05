export class ApiError extends Error {
  status: number; code: string; field?: string; warnings?: string[];
  constructor(status: number, code: string, message: string, field?: string, warnings?: string[]) {
    super(message);
    this.status = status; this.code = code; this.field = field; this.warnings = warnings;
  }
}
export function errorResponse(e: unknown): Response {
  if (e instanceof ApiError) {
    return Response.json(
      { code: e.code, message: e.message, field: e.field, warnings: e.warnings },
      { status: e.status },
    );
  }
  console.error(e);
  return Response.json({ code: "INTERNAL", message: "Lỗi hệ thống, thử lại sau" }, { status: 500 });
}
