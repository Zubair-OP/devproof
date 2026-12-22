"use client";

import { IMAGE_TYPES } from "@devproof/shared";
import { LoaderCircleIcon } from "lucide-react";
import { useRef, useState, type ComponentProps } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { uploadImage } from "@/lib/posts";

interface ImageButtonProps extends ComponentProps<typeof Button> {
  onUploaded: (url: string) => void;
}

/** Opens the file picker, uploads the image and gives back its address. */
export function ImageButton({ onUploaded, children, ...props }: ImageButtonProps) {
  const input = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);

  async function upload(file: File) {
    setIsUploading(true);
    try {
      onUploaded(await uploadImage(file));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "The image did not upload.");
    } finally {
      setIsUploading(false);
    }
  }

  return (
    <>
      <input
        ref={input}
        type="file"
        accept={IMAGE_TYPES.join(",")}
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          // Cleared, so the same file can be picked again after an error.
          event.target.value = "";
          if (file) void upload(file);
        }}
      />
      <Button
        {...props}
        disabled={isUploading}
        aria-busy={isUploading}
        onClick={() => input.current?.click()}
      >
        {isUploading ? <LoaderCircleIcon aria-hidden className="animate-spin" /> : children}
      </Button>
      <span role="status" className="sr-only">
        {isUploading && "Uploading image"}
      </span>
    </>
  );
}
