import React, {ReactNode} from "react";
import AppWrappers from "./AppWrappers";

export default function RootLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <html lang="zh-HK">
      <head>
        <title> Innox AI Terminal</title>
        <meta name="description" content="INNOX AI 新金融專業分析AI Terminal 智能平台
專為香港金融企業打造的AI智能分析平台。整合股票分析、DCF模型、公司研究、交易分析等功能，助力投資團隊和銷售人員提升專業分析能力，為客戶提供更精準的投資建議。" />
      </head>
      <body id="root">
        <AppWrappers children={children} />
      </body>
    </html>
  );
}
