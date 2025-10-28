import React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { formatDistanceToNow } from "date-fns";
import { LikeButton } from "@/components/social/LikeButton";
import { CommentThread } from "@/components/social/CommentThread";
import { useAuth } from "@/components/auth-provider";
import { FlagButton } from "@/components/social/FlagButton";

type Media = { type: string; url: string; name: string };

export const PostCard: React.FC<{ post: { id: string; author_id: string; content: string; media: Media[]; created_at: string } }> = ({ post }) => {
  const { user } = useAuth();
  const when = formatDistanceToNow(new Date(post.created_at), { addSuffix: true });
  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex gap-3">
          <Avatar className="h-8 w-8">
            <AvatarFallback>{post.author_id.slice(0, 2).toUpperCase()}</AvatarFallback>
          </Avatar>
          <div className="flex-1 min-w-0">
            <div className="text-xs text-muted-foreground">{when}</div>
            <div className="whitespace-pre-wrap break-words mt-1">{post.content}</div>
            {post.media?.length > 0 && (
              <div className="mt-2 grid gap-2 grid-cols-2">
                {post.media.map((m, i) => (
                  m.type.startsWith("image/") ? (
                    <img key={i} src={m.url} alt={m.name} className="rounded-md object-cover w-full" />
                  ) : (
                    <video key={i} src={m.url} controls className="rounded-md w-full" />
                  )
                ))}
              </div>
            )}
            <div className="mt-3 flex items-center gap-4 text-sm text-muted-foreground">
              <LikeButton postId={post.id} userId={user?.id} />
              <span>Comment</span>
              <span>Share</span>
              <FlagButton postId={post.id} />
            </div>
            <div className="mt-3">
              <CommentThread postId={post.id} />
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};


