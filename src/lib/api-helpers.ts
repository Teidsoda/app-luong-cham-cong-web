import { z } from "zod";
import { ApiError } from "./errors";

export async function parseBody<T>(req: Request, schema: z.ZodType<T>): Promise<T> {
  let json: unknown;
  try { json = await req.json(); } catch {
    throw new ApiError(400, "INVALID_JSON", "Dữ liệu gửi lên không phải JSON hợp lệ");
  }
  const parsed = schema.safeParse(json);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    throw new ApiError(422, "VALIDATION", first?.message ?? "Dữ liệu không hợp lệ",
      first?.path.join(".") || undefined);
  }
  return parsed.data;
}
