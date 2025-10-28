import React, { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { trackEvent } from "@/lib/utils";

const MAX_CHARS = 1000;

export const PostComposer: React.FC = () => {
  const [content, setContent] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const { toast } = useToast();

  const onFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files || []);
    setFiles(prev => [...prev, ...selected]);
  };

  const handleSubmit = async () => {
    if (!content.trim() && files.length === 0) {
      toast({ title: "Add content or media before posting" });
      return;
    }
    if (content.length > MAX_CHARS) return;

    setSubmitting(true);
    try {
      // 1. Upload media (if any)
      const mediaEntries: { type: string; url: string; name: string }[] = [];
      for (const file of files) {
        const ext = file.name.split(".").pop() || "bin";
        const path = `posts/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
        const { error: upErr } = await supabase.storage.from("social-wall").upload(path, file, { upsert: false });
        if (upErr) throw upErr;
        const { data: pub } = supabase.storage.from("social-wall").getPublicUrl(path);
        mediaEntries.push({ type: file.type, url: pub.publicUrl, name: file.name });
      }

      // 2. Insert post
      const { error: insertErr } = await supabase.from("posts").insert({ content: content.trim(), media: mediaEntries });
      if (insertErr) throw insertErr;

      setContent("");
      setFiles([]);
      toast({ title: "Posted!" });
      trackEvent("post_create_success", { mediaCount: mediaEntries.length });
    } catch (e: any) {
      toast({ title: "Failed to post", description: e.message, variant: "destructive" });
      trackEvent("post_create_error", { message: e.message });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="rounded-lg border p-4 bg-background">
      <Textarea
        value={content}
        onChange={(e) => setContent(e.target.value)}
        placeholder="Share an update..."
        className="min-h-24"
        maxLength={MAX_CHARS}
      />
      <div className="mt-2 flex items-center justify-between">
        <div className="text-xs text-muted-foreground">{content.length}/{MAX_CHARS}</div>
        <div className="flex items-center gap-2">
          <input type="file" multiple accept="image/*,video/*" onChange={onFileChange} />
          <Button onClick={handleSubmit} disabled={submitting || (!content.trim() && files.length === 0)}>
            {submitting ? "Posting..." : "Post"}
          </Button>
        </div>
      </div>
      {files.length > 0 && (
        <div className="mt-2 grid grid-cols-3 gap-2">
          {files.map((f, i) => (
            <div key={i} className="text-xs truncate" title={f.name}>{f.name}</div>
          ))}
        </div>
      )}
    </div>
  );
};


