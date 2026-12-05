import type { NextConfig } from "next";

// Ban web (Thay doi kien truc so 2): khong con module native (lop du lieu
// libSQL thuan JS) va khong con che do standalone cho dong goi Electron —
// dung cau hinh mac dinh cua Next, tuong thich Vercel (Chang 1) va VPS (Chang 2).
const nextConfig: NextConfig = {};

export default nextConfig;
