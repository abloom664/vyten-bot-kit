import React, { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/components/auth-provider";
import { trackEvent } from "@/lib/utils";

type Comment = {
  id: string;
  post_id: string;
  author_id: string;
  content: string;
  parent_comment_id: string | null;
  created_at: string;
};

export const CommentThread: React.FC<{ postId: string }> = ({ postId }) => {
  const { user } = useAuth();
  const [comments, setComments] = useState<Comment[]>([]);
  const [content, setContent] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const init = async () => {
      const { data } = await supabase
        .from("post_comments")
        .select("id, post_id, author_id, content, parent_comment_id, created_at")
        .eq("post_id", postId)
        .order("created_at", { ascending: true });
      setComments(data || []);
    };
    init();
    const channel = supabase
      .channel(`comments:${postId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "post_comments", filter: `post_id=eq.${postId}` }, (payload) => {
        const row = payload.new as any;
        setComments(prev => [...prev, row]);
      })
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "post_comments", filter: `post_id=eq.${postId}` }, (payload) => {
        const row = payload.old as any;
        setComments(prev => prev.filter(c => c.id !== row.id));
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [postId]);

  const submit = async () => {
    if (!user || !content.trim()) return;
    setBusy(true);
    const optimistic = {
      id: `tmp-${Math.random().toString(36).slice(2)}`,
      post_id: postId,
      author_id: user.id,
      content: content.trim(),
      parent_comment_id: null as string | null,
      created_at: new Date().toISOString(),
    };
    setComments(prev => [...prev, optimistic]);
    setContent("");
    try {
      const { error } = await supabase.from("post_comments").insert({ post_id: postId, author_id: user.id, content: optimistic.content });
      if (error) throw error;
      trackEvent("comment_create", { postId });
    } catch {
      setComments(prev => prev.filter(c => c.id !== optimistic.id));
      setContent(optimistic.content);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="space-y-2">
        {comments.map(c => (
          <div key={c.id} className="text-sm">
            <span className="text-muted-foreground mr-2">{c.author_id.slice(0, 6)}</span>
            <span>{c.content}</span>
          </div>
        ))}
      </div>
      <div className="flex gap-2">
        <Textarea value={content} onChange={(e) => setContent(e.target.value)} placeholder="Write a comment" className="min-h-10" />
        <Button onClick={submit} disabled={busy || !content.trim()}>Reply</Button>
      </div>
    </div>
  );
};


