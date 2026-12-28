"use client";

import { useEffect, useRef, useState } from "react";
import {
  CopyIcon,
  DownloadIcon,
  ImageIcon,
  Loader2Icon,
  UploadIcon,
} from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress, ProgressLabel, ProgressValue } from "@/components/ui/progress";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  decodeImageFile,
  fileFromClipboard,
  isAcceptedImage,
} from "@/lib/engine/input.js";
import { convertImage } from "@/lib/engine/pipeline.js";

type Mode = "accuracy" | "compact";

type Stats = {
  estimated_image_tokens: number;
  estimated_text_tokens: number;
  compression_ratio: number;
  processing_ms: number;
  original_bytes: number;
  representation_bytes: number;
  note: string;
};

type ConvertResult = {
  representation: unknown;
  clipboardText: string;
  stats: Stats;
};

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function Converter() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const previewUrlRef = useRef<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewMeta, setPreviewMeta] = useState("");
  const [mode, setMode] = useState<Mode>("accuracy");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("Ready");
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");
  const [result, setResult] = useState<ConvertResult | null>(null);
  const [copied, setCopied] = useState(false);
  const [dragOver, setDragOver] = useState(false);

  useEffect(() => {
    const onPaste = (event: ClipboardEvent) => {
      const pasted = fileFromClipboard(event);
      if (pasted) {
        event.preventDefault();
        void acceptFile(pasted);
      }
    };
    document.addEventListener("paste", onPaste);
    return () => document.removeEventListener("paste", onPaste);
  }, []);

  useEffect(() => {
    return () => {
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    };
  }, []);

  async function acceptFile(nextFile: File) {
    setError("");
    if (!isAcceptedImage(nextFile)) {
      setError("Use a PNG, JPG, JPEG, or WebP image.");
      return;
    }

    const decoded = await decodeImageFile(nextFile);
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    const url = URL.createObjectURL(nextFile);
    previewUrlRef.current = url;
    setFile(nextFile);
    setPreviewUrl(url);
    setPreviewMeta(
      `${decoded.width}×${decoded.height} · ${nextFile.type || "image"} · ${formatBytes(nextFile.size)}`
    );
    setResult(null);
    setCopied(false);
    decoded.bitmap.close();
  }

  async function runConvert() {
    if (!file) return;
    setBusy(true);
    setError("");
    setStatus("Starting");
    setProgress(2);
    try {
      const converted = (await convertImage(file, mode, ({ message, progress: value }) => {
        setStatus(message);
        setProgress(Math.round((value || 0) * 100));
      })) as ConvertResult;
      setResult(converted);
      setStatus("Done");
      setProgress(100);
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : "Conversion failed.";
      setError(message);
    } finally {
      setBusy(false);
    }
  }

  async function copyOutput() {
    if (!result) return;
    await navigator.clipboard.writeText(result.clipboardText);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1200);
  }

  function downloadOutput() {
    if (!result) return;
    const blob = new Blob([JSON.stringify(result.representation, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "effisight-representation.json";
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <Card>
        <CardHeader>
          <CardTitle>Image</CardTitle>
          <CardDescription>
            Paste with Ctrl+V, drop a file, or upload PNG, JPG, JPEG, or WebP.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          <button
            type="button"
            className={`flex min-h-56 flex-col items-center justify-center gap-3 rounded-xl border border-dashed px-4 py-8 text-center transition-colors ${
              dragOver ? "border-foreground bg-muted" : "border-border bg-muted/40"
            }`}
            onClick={() => fileInputRef.current?.click()}
            onDragOver={(event) => {
              event.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(event) => {
              event.preventDefault();
              setDragOver(false);
              const dropped = event.dataTransfer.files?.[0];
              if (dropped) void acceptFile(dropped);
            }}
          >
            {previewUrl ? (
              // Blob previews stay in memory and are not uploaded.
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={previewUrl}
                alt="Selected image preview"
                className="max-h-64 w-full rounded-lg object-contain"
              />
            ) : (
              <>
                <div className="flex size-10 items-center justify-center rounded-full bg-background ring-1 ring-foreground/10">
                  <ImageIcon className="size-4" />
                </div>
                <div className="grid gap-1">
                  <p className="font-medium">Drop an image here</p>
                  <p className="text-muted-foreground">
                    Screenshots, photos, charts, diagrams, and documents
                  </p>
                </div>
              </>
            )}
          </button>
          {previewMeta ? (
            <p className="text-sm text-muted-foreground">{previewMeta}</p>
          ) : null}
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => fileInputRef.current?.click()}
            >
              <UploadIcon data-icon="inline-start" />
              Upload image
            </Button>
            <Input
              ref={fileInputRef}
              id="image-upload"
              type="file"
              accept="image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp"
              className="hidden"
              onChange={(event) => {
                const selected = event.target.files?.[0];
                if (selected) void acceptFile(selected);
              }}
            />
          </div>
          <div className="grid gap-2">
            <Label>Mode</Label>
            <Tabs
              value={mode}
              onValueChange={(value) => {
                if (value === "accuracy" || value === "compact") setMode(value);
              }}
            >
              <TabsList>
                <TabsTrigger value="accuracy">Accuracy</TabsTrigger>
                <TabsTrigger value="compact">Compact</TabsTrigger>
              </TabsList>
            </Tabs>
            <p className="text-sm text-muted-foreground">
              {mode === "accuracy"
                ? "Keeps more OCR detail, boxes, confidence scores, and relationships."
                : "Keeps the essential text, objects, and layout with fewer tokens."}
            </p>
          </div>
          {busy ? (
            <Progress value={progress}>
              <ProgressLabel>{status}</ProgressLabel>
              <ProgressValue />
            </Progress>
          ) : null}
          {error ? (
            <Alert variant="destructive">
              <AlertTitle>Could not convert</AlertTitle>
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          ) : null}
        </CardContent>
        <CardFooter className="justify-end">
          <Button type="button" disabled={!file || busy} onClick={() => void runConvert()}>
            {busy ? <Loader2Icon className="animate-spin" data-icon="inline-start" /> : null}
            Convert
          </Button>
        </CardFooter>
      </Card>

      <Card className="min-w-0">
        <CardHeader>
          <CardTitle>Structured output</CardTitle>
          <CardDescription>
            Copy this into a text-only LLM, or download the JSON.
          </CardDescription>
          <div className="col-start-2 row-span-2 row-start-1 flex gap-2 self-start justify-self-end">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={!result}
              onClick={() => void copyOutput()}
            >
              <CopyIcon data-icon="inline-start" />
              {copied ? "Copied" : "Copy"}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={!result}
              onClick={downloadOutput}
            >
              <DownloadIcon data-icon="inline-start" />
              JSON
            </Button>
          </div>
        </CardHeader>
        <CardContent className="grid gap-4">
          {result ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Stat label="Image tokens" value={String(result.stats.estimated_image_tokens)} />
              <Stat label="Text tokens" value={String(result.stats.estimated_text_tokens)} />
              <Stat label="Ratio" value={`${result.stats.compression_ratio}×`} />
              <Stat label="Time" value={`${result.stats.processing_ms} ms`} />
            </div>
          ) : null}
          {result ? (
            <p className="text-sm text-muted-foreground">
              {formatBytes(result.stats.original_bytes)} original vs{" "}
              {formatBytes(result.stats.representation_bytes)} representation.{" "}
              {result.stats.note}
            </p>
          ) : null}
          <ScrollArea className="h-80 rounded-lg border bg-muted/30">
            <pre className="max-w-full p-3 font-mono text-xs leading-5 break-words whitespace-pre-wrap text-foreground">
              {result
                ? JSON.stringify(result.representation, null, 2)
                : "Converted representation will appear here."}
            </pre>
          </ScrollArea>
        </CardContent>
      </Card>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <Card size="sm">
      <CardHeader>
        <CardDescription>{label}</CardDescription>
        <CardTitle className="tabular-nums">{value}</CardTitle>
      </CardHeader>
    </Card>
  );
}
