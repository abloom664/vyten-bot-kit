import React, { useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { PostCard } from "@/components/social/PostCard";
import { Input } from "@/components/ui/input";

type Post = {
  id: string;
  author_id: string;
  content: string;
  media: { type: string; url: string; name: string }[];
  created_at: string;
};

const PAGE_SIZE = 10;

export const Feed: React.FC = () => {
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(false);
  const [endReached, setEndReached] = useState(false);
  const cursorRef = useRef<string | null>(null);
  const [q, setQ] = useState("");

  const fetchPage = async () => {
    if (loading || endReached) return;
    setLoading(true);
    try {
      const query = supabase
        .from("posts")
        .select("id, author_id, content, media, created_at")
        .eq("is_hidden", false)
        .order("created_at", { ascending: false })
        .limit(PAGE_SIZE);
      if (cursorRef.current) {
        query.lt("created_at", cursorRef.current);
      }
      if (q.trim()) {
        // uses generated tsvector column posts_search
        // @ts-expect-error supabase-js types don't expose textSearch generics well
        query.textSearch("posts_search", q.trim(), { type: "websearch" });
      }
      const { data, error } = await query;
      if (error) throw error;
      if (!data || data.length === 0) {
        setEndReached(true);
      } else {
        setPosts(prev => [...prev, ...data]);
        cursorRef.current = data[data.length - 1].created_at;
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // reset when query changes
    setPosts([]);
    cursorRef.current = null;
    setEndReached(false);
    fetchPage();
    // Realtime subscription for new posts
    const channel = supabase
      .channel("social-wall:posts")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "posts" }, (payload) => {
        const row = payload.new as any;
        if (row.is_hidden) return;
        setPosts(prev => [{
          id: row.id,
          author_id: row.author_id,
          content: row.content,
          media: row.media || [],
          created_at: row.created_at,
        }, ...prev]);
      })
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [q]);

  const onIntersect = useMemo(() => {
    let io: IntersectionObserver | null = null;
    return (node: Element | null) => {
      if (io) io.disconnect();
      if (node) {
        io = new IntersectionObserver((entries) => {
          if (entries[0].isIntersecting) fetchPage();
        });
        io.observe(node);
      }
    };
  }, []);

  return (
    <div className="space-y-4">
      <div>
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search posts" />
      </div>
      {posts.map((p) => (
        <PostCard key={p.id} post={p} />
      ))}
      {!endReached && (
        <div ref={onIntersect as any} className="h-8" />
      )}
      {loading && <div className="text-center text-sm text-muted-foreground">Loading…</div>}
      {endReached && posts.length === 0 && (
        <div className="text-center text-sm text-muted-foreground">No posts yet.</div>
      )}
    </div>
  );
};


