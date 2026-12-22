import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Markdown } from "@/components/post/markdown";

const render = (content: string) => renderToStaticMarkup(<Markdown content={content} />);

describe("unsafe Markdown", () => {
  it.each([
    "<script>alert(1)</script>",
    "text <script>alert(1)</script> text",
    '<img src="x" onerror="alert(1)">',
    '<iframe src="https://evil.test"></iframe>',
    '<svg onload="alert(1)"></svg>',
    '<a href="javascript:alert(1)">x</a>',
    "<style>body { display: none }</style>",
    '<form action="https://evil.test"><input name="password"></form>',
  ])("makes no element from %s", (content) => {
    const html = render(`before\n\n${content}\n\nafter`);
    expect(html).toContain("after");
    expect(html).not.toMatch(/<(script|img|iframe|svg|style|form|input|a)\b/i);
  });

  it.each([
    "[x](javascript:alert(1))",
    "[x](JaVaScRiPt:alert(1))",
    "[x](java&#115;cript:alert(1))",
    "[x](&#x09;javascript:alert(1))",
    "[x](vbscript:msgbox(1))",
    "[x](data:text/html;base64,PHNjcmlwdD4=)",
    "[x][ref]\n\n[ref]: javascript:alert(1)",
    "![x](javascript:alert(1))",
    "![x](data:image/svg+xml;base64,PHN2Zz4=)",
    "<javascript:alert(1)>",
  ])("removes the address of %s", (content) => {
    const html = render(content);
    expect(html).not.toMatch(/(href|src)="[^"]*(script|data):/i);
    expect(html).not.toContain("<a ");
  });

  it("does not let a language name or an image text leave its attribute", () => {
    const html = render('```"><script>alert(1)</script>\n1\n```\n\n![" onerror="alert(1)](a.png)');
    expect(html).not.toContain("<script");
    expect(html).not.toMatch(/<img[^>]* onerror="/);
  });
});

describe("normal Markdown", () => {
  it("shows tables, lists, links and code", () => {
    const html = render(
      "# Top\n\n- [x] done\n\n| a |\n|---|\n| 1 |\n\n[site](https://example.com)\n\n```js run name=a\nconst a = 1 < 2;\n```",
    );
    expect(html).toContain("<table");
    expect(html).toContain('href="https://example.com"');
    expect(html).toContain('type="checkbox"');
    expect(html).toContain("const a = 1 &lt; 2;");
    expect(html).not.toContain("<h1");
  });

  it("links a footnote to its text", () => {
    const html = render("Text[^1]\n\n[^1]: Note");
    const target = /href="#(user-content-fn-1)"/.exec(html)?.[1];
    expect(target).toBeDefined();
    expect(html).toContain(`id="${target}"`);
  });
});
