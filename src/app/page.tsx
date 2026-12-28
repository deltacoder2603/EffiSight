import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Converter } from "@/components/converter";

const steps = [
  {
    title: "Add an image",
    body: "Paste, drop, or upload a screenshot, photo, chart, diagram, or document.",
  },
  {
    title: "Convert locally",
    body: "OCR, regions, colors, and object detection run in the browser. The image is not uploaded.",
  },
  {
    title: "Give it to an LLM",
    body: "Copy the structured representation into ChatGPT, Claude, Gemini, or any text-only model.",
  },
];

const benchmarks = [
  { label: "Accuracy ratio", value: "0.89×" },
  { label: "Compact ratio", value: "1.73×" },
  { label: "Accuracy facts", value: "27/40" },
  { label: "Compact facts", value: "24/40" },
];

export default function Home() {
  return (
    <div className="flex min-h-full flex-col">
      <header className="border-b">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex size-8 items-center justify-center rounded-lg bg-primary text-sm font-semibold text-primary-foreground">
              E
            </div>
            <div>
              <p className="text-sm font-medium">EffiSight</p>
              <p className="text-xs text-muted-foreground">Local image to text</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="outline">On-device</Badge>
            <Button variant="ghost" size="sm" nativeButton={false} render={<a href="#convert" />}>
              Convert
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-12 px-4 py-10 sm:px-6">
        <section className="grid max-w-3xl gap-4">
          <Badge variant="secondary">Black and white, local-first</Badge>
          <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">
            Turn images into compact text an LLM can read.
          </h1>
          <p className="text-base text-muted-foreground sm:text-lg">
            EffiSight converts screenshots, photos, charts, diagrams, and documents
            into structured representations. Processing stays in your browser. No
            API keys. No image upload.
          </p>
        </section>

        <section id="convert" className="grid gap-4">
          <div className="grid gap-1">
            <h2 className="text-xl font-medium">Convert</h2>
            <p className="text-sm text-muted-foreground">
              Token counts are estimates. Lower token cost is recorded separately
              from accuracy.
            </p>
          </div>
          <Converter />
        </section>

        <Separator />

        <section className="grid gap-4">
          <h2 className="text-xl font-medium">How it works</h2>
          <div className="grid gap-4 md:grid-cols-3">
            {steps.map((step) => (
              <Card key={step.title}>
                <CardHeader>
                  <CardTitle>{step.title}</CardTitle>
                  <CardDescription>{step.body}</CardDescription>
                </CardHeader>
              </Card>
            ))}
          </div>
        </section>

        <section className="grid gap-4">
          <div className="grid gap-1">
            <h2 className="text-xl font-medium">Benchmark summary</h2>
            <p className="text-sm text-muted-foreground">
              Eight public images were converted in both modes. Full tables are in
              RESULTS.md.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {benchmarks.map((item) => (
              <Card key={item.label} size="sm">
                <CardHeader>
                  <CardDescription>{item.label}</CardDescription>
                  <CardTitle className="text-2xl tabular-nums">{item.value}</CardTitle>
                </CardHeader>
              </Card>
            ))}
          </div>
          <Card>
            <CardHeader>
              <CardTitle>What the runs showed</CardTitle>
              <CardDescription>
                Compact Mode usually used fewer tokens than the GPT-4o-style vision
                estimate. Accuracy Mode kept more OCR detail and often used more
                tokens on dense documents and diagrams.
              </CardDescription>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground">
              Screenshots and flowcharts retained the key facts. Photos missed some
              people and signs. Charts kept titles and task names, with weaker
              month, bar, and old-type OCR. The N2 diagram kept only Input and
              Output.
            </CardContent>
          </Card>
        </section>

        <section className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Privacy</CardTitle>
              <CardDescription>
                Conversion runs in this page. Runtime libraries and models are
                served from this site. Preview and output stay in memory until you
                copy or download them.
              </CardDescription>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Limits</CardTitle>
              <CardDescription>
                OCR can misread text. Object detection only knows the 80 COCO
                classes. Charts and diagrams are described with text, regions, and
                uncertainty instead of invented labels.
              </CardDescription>
            </CardHeader>
          </Card>
        </section>
      </main>

      <footer className="border-t">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-4 text-sm text-muted-foreground sm:px-6">
          <p>EffiSight</p>
          <p>Local conversion. No paid APIs.</p>
        </div>
      </footer>
    </div>
  );
}
