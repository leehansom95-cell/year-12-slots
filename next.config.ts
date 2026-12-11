import type { NextConfig } from "next";

/**
 * JS를 실행하지 않는 미리보기 봇은 <head>에서 메타 태그를 바로 읽어야 한다.
 * Next 기본 목록에 카카오톡(kakaotalk-scrap)·다음이 없어서 추가한다.
 * 앞부분은 Next 16 기본값과 같다.
 */
const HTML_LIMITED_BOTS =
  /[\w-]-Google|Google-[\w-]|Chrome-Lighthouse|Slurp|DuckDuckBot|baiduspider|yandex|sogou|bitlybot|tumblr|vkShare|quora link preview|redditbot|ia_archiver|Bingbot|BingPreview|applebot|facebookexternalhit|facebookcatalog|Twitterbot|LinkedInBot|Slackbot|Discordbot|WhatsApp|SkypeUriPreview|Yeti|googleweblight|kakaotalk-scrap|Daum|TelegramBot/i;

const nextConfig: NextConfig = {
  /* config options here */
  htmlLimitedBots: HTML_LIMITED_BOTS,
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
