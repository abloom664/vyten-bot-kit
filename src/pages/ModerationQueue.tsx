import React, { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";

type Flagged = {
  id: string;
  post_id: string;
  reason: string | null;
  created_at: string;
};

const ModerationQueue: React.FC = () => {
  const [flags, setFlags] = useState<Flagged[]>([]);

  useEffect(() => {
    const load = async () => {
      const { data } = await supabase.from("post_flags").select("id, post_id, reason, created_at").order("created_at", { ascending: false });
      setFlags(data || []);
    };
    load();
  }, []);

  const hide = async (postId: string) => {
    await supabase.from("posts").update({ is_hidden: true, hidden_reason: "moderator" }).eq("id", postId);
    await supabase.from("moderation_actions").insert({ post_id: postId, moderator_id: (await supabase.auth.getUser()).data.user?.id, action: "hide", reason: "queue action" });
  };
  const unhide = async (postId: string) => {
    await supabase.from("posts").update({ is_hidden: false, hidden_reason: null }).eq("id", postId);
    await supabase.from("moderation_actions").insert({ post_id: postId, moderator_id: (await supabase.auth.getUser()).data.user?.id, action: "unhide", reason: "queue action" });
  };
  const remove = async (postId: string) => {
    await supabase.from("posts").delete().eq("id", postId);
    await supabase.from("moderation_actions").insert({ post_id: postId, moderator_id: (await supabase.auth.getUser()).data.user?.id, action: "delete", reason: "queue action" });
  };

  return (
    <div className="container mx-auto max-w-3xl px-4 py-6 space-y-4">
      <h1 className="text-xl font-semibold">Moderation Queue</h1>
      {flags.length === 0 ? (
        <div className="text-sm text-muted-foreground">No flagged posts.</div>
      ) : (
        flags.map(f => (
          <div key={f.id} className="border rounded p-3 flex items-center justify-between">
            <div>
              <div className="text-sm">Post: {f.post_id}</div>
              <div className="text-xs text-muted-foreground">Reason: {f.reason || "n/a"}</div>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={() => hide(f.post_id)}>Hide</Button>
              <Button variant="outline" size="sm" onClick={() => unhide(f.post_id)}>Unhide</Button>
              <Button variant="destructive" size="sm" onClick={() => remove(f.post_id)}>Delete</Button>
            </div>
          </div>
        ))
      )}
    </div>
  );
};

export default ModerationQueue;


