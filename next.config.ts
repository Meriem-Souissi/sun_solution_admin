import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  reactCompiler: true,

  images: {
    // Images autorisées pour <Image> : seulement celles de NOTRE compte Cloudinary
    // (le nom du compte vient du fichier .env)
    remotePatterns: [
      new URL(`https://res.cloudinary.com/${process.env.CLOUDINARY_CLOUD_NAME}/image/upload/**`),
    ],
  },
};

export default nextConfig;
