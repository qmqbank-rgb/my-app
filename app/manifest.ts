import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "QMQBank - Madrasah Question Bank",
    short_name: "QMQBank",
    description: "মাদ্রাসাভিত্তিক অনলাইন প্রশ্ন ব্যাংক",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#ffffff",
    theme_color: "#166534",
    icons: [
      {
        src: "/qmqbank_favicon_128x128.png",
        sizes: "128x128",
        type: "image/png",
      },
      {
        src: "/qmqbank_favicon_256x256.png",
        sizes: "256x256",
        type: "image/png",
      },
    ],
  };
}
