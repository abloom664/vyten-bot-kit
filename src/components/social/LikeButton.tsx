import React, { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { trackEvent } from "@/lib/utils";

export const LikeButton: React.FC<{ postId: string; userId?: string }>
  = ({ postId, userId }) => {
  const [liked, setLiked] = useState(false);
  const [count, setCount] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let mounted = true;
    const init = async () => {
      const [{ data: me }, { data: agg }] = await Promise.all([
        userId ? supabase.from("post_likes").select("post_id").eq("post_id", postId).eq("user_id", userId).maybeSingle() : Promise.resolve({ data: null } as any),
        supabase.from("post_likes").select("post_id", { count: 'exact', head: true }).eq("post_id", postId)
      ]);
      if (!mounted) return;
      setLiked(!!me);
      setCount((agg as any)?.count ?? 0);
    };
    init();
    const channel = supabase
      .channel(`likes:${postId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "post_likes", filter: `post_id=eq.${postId}` }, () => setCount(c => (c ?? 0) + 1))
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "post_likes", filter: `post_id=eq.${postId}` }, () => setCount(c => Math.max((c ?? 1) - 1, 0)))
      .subscribe();
    return () => { mounted = false; supabase.removeChannel(channel); };
  }, [postId, userId]);

  const toggle = async () => {
    if (!userId || busy) return;
    setBusy(true);
    const optimistic = !liked;
    setLiked(optimistic);
    setCount(c => (c ?? 0) + (optimistic ? 1 : -1));
    try {
      if (optimistic) {
        const { error } = await supabase.from("post_likes").insert({ post_id: postId, user_id: userId });
        if (error) throw error;
        trackEvent("like_toggle", { postId, liked: true });
      } else {
        const { error } = await supabase.from("post_likes").delete().eq("post_id", postId).eq("user_id", userId);
        if (error) throw error;
        trackEvent("like_toggle", { postId, liked: false });
      }
    } catch {
      // revert on error
      setLiked(!optimistic);
      setCount(c => (c ?? 0) + (optimistic ? -1 : 1));
    } finally {
      setBusy(false);
    }
  };

  return (
    <button onClick={toggle} disabled={busy} className={liked ? "text-foreground" : "text-muted-foreground hover:text-foreground"}>
      {liked ? "♥" : "♡"} {count ?? ""}
    </button>
  );
};


