import React from "react";
import { Protected } from "@/components/auth-provider";
import { Feed } from "@/components/social/Feed";
import { PostComposer } from "@/components/social/PostComposer";

const SocialWallPage: React.FC = () => {
  return (
    <Protected>
      <div className="container mx-auto max-w-2xl px-4 py-6 space-y-6">
        <PostComposer />
        <Feed />
      </div>
    </Protected>
  );
};

export default SocialWallPage;


