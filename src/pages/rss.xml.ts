import rss from "@astrojs/rss";
import type { APIContext } from "astro";
import { SITE } from "../config/site";
import { getPublishedVideos } from "../utils/video";

export async function GET(context: APIContext) {
  const videos = await getPublishedVideos();
  return rss({
    title: SITE.title,
    description: SITE.description,
    site: context.site ?? SITE.url,
    items: videos.map((video) => ({
      title: video.data.title,
      pubDate: video.data.date,
      description: video.data.description,
      link: `/videos/${video.id}/`,
    })),
    customData: `<language>${SITE.locale}</language>`,
  });
}
