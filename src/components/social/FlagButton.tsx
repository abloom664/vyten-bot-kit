import React, { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/components/auth-provider";

export const FlagButton: React.FC<{ postId: string }> = ({ postId }) => {
  const { user } = useAuth();
  const [busy, setBusy] = useState(false);

  const flag = async () => {
    if (!user || busy) return;
    setBusy(true);
    try {
      await supabase.from("post_flags").insert({ post_id: postId, reporter_id: user.id, reason: "user flag" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Button variant="ghost" size="sm" onClick={flag} disabled={busy}>Flag</Button>
  );
};


