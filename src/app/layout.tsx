import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Compass — 議事録ドリブン タスク管理",
  description:
    "Web会議の文字起こしから議事録を自動生成し、クライアント・案件単位でタスクを管理するAI秘書アプリ",
};

// 保存テーマを描画前に適用(FOUC抑制)。既定はライト(html の data-theme)。
const themeScript = `(function(){try{var t=localStorage.getItem('compass.theme');if(t==='dark'||t==='light'){document.documentElement.setAttribute('data-theme',t);}}catch(e){}})();`;

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ja" data-theme="light">
      <body>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        {children}
      </body>
    </html>
  );
}
