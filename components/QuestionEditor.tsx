
"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import type { Editor } from "@tiptap/react";
import { Extension, Mark } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import TextAlign from "@tiptap/extension-text-align";
import Color from "@tiptap/extension-color";
import Highlight from "@tiptap/extension-highlight";
import TableRow from "@tiptap/extension-table-row";
import TableCell from "@tiptap/extension-table-cell";
import TableHeader from "@tiptap/extension-table-header";
import Image from "@tiptap/extension-image";
import Link from "@tiptap/extension-link";
import Placeholder from "@tiptap/extension-placeholder";
import Subscript from "@tiptap/extension-subscript";
import Superscript from "@tiptap/extension-superscript";
import { TextStyle } from "@tiptap/extension-text-style";
import { Table } from "@tiptap/extension-table";
import { convertBijoyToUnicode, shouldConvertAsBijoy } from "bijoy2unicode";

// Self-hosted fonts
import "@fontsource/noto-serif-bengali/400.css";
import "@fontsource/noto-sans-bengali/400.css";
import "@fontsource/hind-siliguri/400.css";
import "@fontsource/amiri/400.css";
import "@fontsource/noto-naskh-arabic/400.css";
import "@fontsource/scheherazade-new/400.css";
import "@fontsource/lateef/400.css";
import "@fontsource/noto-nastaliq-urdu/400.css";
import "@hixbe/kalpurush/400.css";

interface QuestionEditorProps {
  content?: string;
  onChange?: (html: string, json: object) => void;
  editable?: boolean;
}

const A4_HEIGHT_PX = (297 * 96) / 25.4;

// Word-এর embedded stylesheet-এর class formatting inline style-এ আনা হয়,
// কারণ ProseMirror paste parser Word-এর <style> block / Mso class সংরক্ষণ করে না।
function applyWordStylesheetRules(doc: Document) {
  const styleTags = Array.from(doc.querySelectorAll("style"));
  const rules: Array<{ selector: string; declarations: string }> = [];

  styleTags.forEach((tag) => {
    const css = tag.textContent || "";
    const rulePattern = /([^{}]+)\{([^{}]+)\}/g;
    let match: RegExpExecArray | null;
    while ((match = rulePattern.exec(css)) !== null) {
      const selectorText = match[1].trim();
      const declarations = match[2];

      // @page, @list, @font-face এবং Word-এর non-element rules বাদ।
      if (!selectorText || selectorText.startsWith("@")) continue;

      selectorText.split(",").forEach((selector) => {
        const cleanSelector = selector.trim();
        if (cleanSelector) {
          rules.push({ selector: cleanSelector, declarations });
        }
      });
    }
  });

  // CSS cascade-এর সাধারণ ক্রম বজায় রাখতে stylesheet order-এই apply করা হয়;
  // element-এর নিজস্ব inline style সর্বোচ্চ priority পায়।
  rules.forEach(({ selector, declarations }) => {
    let elements: NodeListOf<Element>;
    try {
      elements = doc.querySelectorAll(selector);
    } catch {
      return;
    }
    elements.forEach((element) => {
      if (!(element instanceof HTMLElement)) return;
      declarations.split(";").forEach((declaration) => {
        const colon = declaration.indexOf(":");
        if (colon < 1) return;
        const property = declaration.slice(0, colon).trim();
        const value = declaration.slice(colon + 1).trim();
        if (!property || !value || property.startsWith("mso-")) return;
        if (!element.style.getPropertyValue(property)) {
          element.style.setProperty(property, value);
        }
      });
    });
  });
}

// Word HTML-কে যতটা সম্ভব lossless-ভাবে TipTap-এর সমর্থিত HTML-এ normalize করা।
function normalizeWordPaste(html: string): string {
  if (typeof window === "undefined") return html;

  const doc = new DOMParser().parseFromString(html, "text/html");
  const paginationProperties = [
    "page-break-before", "page-break-after", "page-break-inside",
    "break-before", "break-after", "break-inside", "mso-break-type", "mso-pagination",
  ];

  // Word-এর MsoNormal/MsoTableGrid ইত্যাদি stylesheet class-এর style হারাতে দেব না।
  applyWordStylesheetRules(doc);

  // Word stylesheet-এ সংজ্ঞায়িত SutonnyMJ/Bijoy class শনাক্ত করা।
  const wordFontClasses = new Set<string>();
  doc.querySelectorAll("style").forEach((styleTag) => {
    const css = styleTag.textContent || "";
    const rulePattern = /([^{}]+)\{([^{}]+)\}/g;
    let match: RegExpExecArray | null;
    while ((match = rulePattern.exec(css)) !== null) {
      const selectorText = match[1];
      const declarations = match[2];

      if (/font-family\s*:[^;}]*(sutonny|bijoy|boishakhi|bangsee)/i.test(declarations)) {
        selectorText.split(",").forEach((selector) => {
          const classMatch = selector.trim().match(/\.([\w-]+)/);
          if (classMatch) wordFontClasses.add(classMatch[1]);
        });
      }
    }
  });

  doc.body.querySelectorAll<HTMLElement>("[style]").forEach((element) => {
    let hadPageBreak = false;
    paginationProperties.forEach((property) => {
      if (element.style.getPropertyValue(property)) {
        hadPageBreak = true;
        element.style.removeProperty(property);
      }
    });
    if (hadPageBreak && ["BR", "DIV", "P"].includes(element.tagName) &&
      !element.textContent?.trim() && !element.querySelector("img, table")) {
      element.remove();
      return;
    }
    if (!element.getAttribute("style")?.trim()) element.removeAttribute("style");
  });

  // Word-এর RTL table-কে LTR করে দেওয়া যাবে না: এতে Word-এর আসল column order
  // উল্টে যায়। Word table direction, row direction ও cell text direction আলাদা করে
  // ধরে রাখা হচ্ছে; CSS-এও এগুলো আলাদাভাবে render হবে।
  doc.body.querySelectorAll<HTMLTableElement>("table").forEach((table) => {
    const readDirection = (element: HTMLElement): "rtl" | "ltr" | null => {
      const dir = (element.getAttribute("dir") || "").toLowerCase();
      if (dir === "rtl" || dir === "ltr") return dir;
      const style = element.getAttribute("style") || "";
      if (/mso-table-dir\s*:\s*rtl|direction\s*:\s*rtl/i.test(style)) return "rtl";
      if (/mso-table-dir\s*:\s*ltr|direction\s*:\s*ltr/i.test(style)) return "ltr";
      return null;
    };

    const firstStructuralElement = table.querySelector("thead, tbody, tfoot, tr");
    const firstStructuralDirection = firstStructuralElement instanceof HTMLElement
      ? readDirection(firstStructuralElement)
      : null;
    const tableDirection = readDirection(table) || firstStructuralDirection;
    if (tableDirection) {
      table.setAttribute("dir", tableDirection);
      table.style.setProperty("direction", tableDirection);
    }
    table.style.removeProperty("mso-table-dir");

    table.querySelectorAll<HTMLElement>("thead, tbody, tfoot, tr").forEach((row) => {
      const direction = readDirection(row) || tableDirection;
      if (direction) {
        row.setAttribute("dir", direction);
        row.style.setProperty("direction", direction);
      }
      row.style.removeProperty("mso-table-dir");
    });

    table.querySelectorAll<HTMLElement>("td, th").forEach((cell) => {
      const direction = readDirection(cell) || tableDirection;
      if (direction) {
        cell.setAttribute("dir", direction);
        cell.style.setProperty("direction", direction);
      }
      cell.style.removeProperty("mso-table-dir");
      const width = cell.style.width || cell.getAttribute("width");
      if (width && !cell.style.width) {
        cell.style.width = /%|px|mm|cm|in/i.test(width) ? width : `${width}px`;
      }
      const colSpan = cell.getAttribute("colspan");
      const rowSpan = cell.getAttribute("rowspan");
      if (colSpan) cell.setAttribute("colspan", colSpan);
      if (rowSpan) cell.setAttribute("rowspan", rowSpan);
    });
  });

  // Word-এর VML/Shape markup TipTap-এর schema বোঝে না। যেসব shape-এ বিকল্প
  // text/alt আছে সেগুলো মুছে না ফেলে পাঠযোগ্য fallback হিসেবে রেখে দেওয়া হয়।
  doc.querySelectorAll("[v\\:shape], v\\:shape, [o\\:sp], o\\:sp").forEach((shape) => {
    const fallback = shape.getAttribute("alt") || shape.getAttribute("title") || shape.textContent?.trim();
    if (fallback) {
      const placeholder = doc.createElement("span");
      placeholder.setAttribute("data-word-object-fallback", "true");
      placeholder.textContent = `[Word object: ${fallback}]`;
      shape.replaceWith(placeholder);
    }
  });

  // কেবল Bijoy/SutonnyMJ-চিহ্নিত টেক্সট Unicode-এ রূপান্তর।
  const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
  const textNodes: Text[] = [];
  while (walker.nextNode()) textNodes.push(walker.currentNode as Text);
  textNodes.forEach((textNode) => {
    const original = textNode.nodeValue || "";
    if (!original.trim()) return;
    let node = textNode.parentElement;
    let isBijoyFont = false;
    while (node && node !== doc.body) {
      const fontFamily = node.style.fontFamily || "";
      const classMatch = Array.from(node.classList).some((name) => wordFontClasses.has(name));
      if (/sutonny|bijoy|boishakhi|bangsee/i.test(fontFamily) || classMatch) {
        isBijoyFont = true;
        break;
      }
      node = node.parentElement;
    }
    if (isBijoyFont && shouldConvertAsBijoy(original, true)) {
      textNode.nodeValue = convertBijoyToUnicode(original);
    }
  });

  // Style block নিজেই paste output-এ না রাখলেও তার computed declarations inline করা হয়েছে।
  doc.querySelectorAll("style").forEach((styleTag) => styleTag.remove());
  return doc.body.innerHTML;
}

// Word-এর inline CSS block, table, cell এবং textStyle-এ ধরে রাখা।
const WordStylePreservation = Extension.create({
  name: "wordStylePreservation",

  addGlobalAttributes() {
    return [
      {
        types: [
          "paragraph",
          "heading",
          "listItem",
          "bulletList",
          "orderedList",
          "blockquote",
          "table",
          "tableRow",
          "tableCell",
          "tableHeader",
          "textStyle",
        ],
        attributes: {
          wordStyle: {
            default: null,
            parseHTML: (element: HTMLElement) =>
              element.getAttribute("style") || null,
            renderHTML: (attributes: { wordStyle?: string | null }) =>
              attributes.wordStyle ? { style: attributes.wordStyle } : {},
          },
        },
      },
    ];
  },
});

// Text Direction: Paragraph, Heading এবং List-এ RTL/LTR
const TextDirection = Extension.create({
  // StarterKit/অন্য extension-এর built-in নামের সঙ্গে সংঘর্ষ এড়াতে unique নাম।
  name: "questionTextDirection",

  addGlobalAttributes() {
    return [
      {
        types: [
          "paragraph",
          "heading",
          "bulletList",
          "orderedList",
          "listItem",
        ],
        attributes: {
          dir: {
            default: null,
            parseHTML: (element: HTMLElement) =>
              element.getAttribute("dir") ||
              (element.style.direction as string) ||
              null,
            renderHTML: (attributes: { dir?: string | null }) =>
              attributes.dir ? { dir: attributes.dir } : {},
          },
        },
      },
    ];
  },
});

// Word table-এর direction attributes: table direction এবং cell text direction আলাদা।
const QuestionTableDirection = Extension.create({
  name: "questionTableDirection",
  addGlobalAttributes() {
    return [{
      types: ["table", "tableRow", "tableCell", "tableHeader"],
      attributes: {
        dir: {
          default: null,
          parseHTML: (element: HTMLElement) => {
            const value = (element.getAttribute("dir") || "").toLowerCase();
            return value === "rtl" || value === "ltr" ? value : null;
          },
          renderHTML: (attributes: { dir?: string | null }) =>
            attributes.dir ? { dir: attributes.dir } : {},
        },
      },
    }];
  },
});

// Font Family এবং Font Size
const QuestionFont = Extension.create({
  name: "questionFont",

  addGlobalAttributes() {
    return [
      {
        types: ["textStyle"],
        attributes: {
          fontFamily: {
            default: null,
            parseHTML: (element: HTMLElement) =>
              element.style.fontFamily || null,
            renderHTML: (attributes: {
              fontFamily?: string | null;
            }) =>
              attributes.fontFamily
                ? { style: `font-family: ${attributes.fontFamily}` }
                : {},
          },

          fontSize: {
            default: null,
            parseHTML: (element: HTMLElement) =>
              element.style.fontSize || null,
            renderHTML: (attributes: {
              fontSize?: string | null;
            }) =>
              attributes.fontSize
                ? { style: `font-size: ${attributes.fontSize}` }
                : {},
          },
        },
      },
    ];
  },
});

// Ordered List-এর নিজস্ব Numbering Style
const QuestionOrderedList = Extension.create({
  name: "questionOrderedListStyle",

  addGlobalAttributes() {
    return [
      {
        types: ["orderedList"],
        attributes: {
          listStyle: {
            default: "decimal",
            parseHTML: (element: HTMLElement) =>
              element.getAttribute("data-list-style") || "decimal",
            renderHTML: (attributes: { listStyle?: string }) => ({
              "data-list-style": attributes.listStyle || "decimal",
            }),
          },
        },
      },
    ];
  },
});

// Line Spacing
const QuestionLineSpacing = Extension.create({
  name: "questionLineSpacing",

  addGlobalAttributes() {
    return [
      {
        types: ["paragraph", "heading", "listItem"],
        attributes: {
          lineHeight: {
            default: null,
            parseHTML: (element: HTMLElement) =>
              element.style.lineHeight || null,
            renderHTML: (attributes: {
              lineHeight?: string | null;
            }) =>
              attributes.lineHeight
                ? { style: `line-height: ${attributes.lineHeight}` }
                : {},
          },
        },
      },
    ];
  },
});


// Paragraph Border: প্রতিটি paragraph node-এ আলাদা border attributes।
const QuestionParagraphBorder = Extension.create({
  name: "questionParagraphBorder",
  addGlobalAttributes() {
    return [{
      types: ["paragraph"],
      attributes: {
        paragraphBorder: {
          default: null,
          parseHTML: (element: HTMLElement) => element.getAttribute("data-paragraph-border") || null,
          renderHTML: (attributes: { paragraphBorder?: string | null }) => {
            const value = attributes.paragraphBorder;
            if (!value) return {};
            return { "data-paragraph-border": value, style: value };
          },
        },
      },
    }];
  },
});

const QuestionTextBorder = Mark.create({
  name: "questionTextBorder",
  inclusive: false,
  parseHTML() { return [{ tag: "span[data-text-border]" }]; },
  renderHTML({ HTMLAttributes }) {
    return ["span", { ...HTMLAttributes, "data-text-border": "true", style: "border-bottom: 1.5px solid currentColor; padding-bottom: 1px;" }, 0];
  },
});

// Table-এ Tab/Shift+Tab cell navigation; list-এ indent/outdent।
const QuestionKeyboard = Extension.create({
  name: "questionKeyboard",
  addKeyboardShortcuts() {
    return {
      Tab: () => {
        if (this.editor.isActive("table")) return this.editor.commands.goToNextCell();
        if (this.editor.isActive("listItem")) return this.editor.commands.sinkListItem("listItem");
        return this.editor.commands.insertContent("\t");
      },
      "Shift-Tab": () => {
        if (this.editor.isActive("table")) return this.editor.commands.goToPreviousCell();
        if (this.editor.isActive("listItem")) return this.editor.commands.liftListItem("listItem");
        return false;
      },
    };
  },
});

interface ToolButtonProps {
  editor: Editor;
  label: string;
  active?: boolean;
  onClick: () => void;
}

function ToolButton({
  label,
  active = false,
  onClick,
}: ToolButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`shrink-0 rounded-md border px-3 py-2 text-sm transition ${
        active
          ? "border-green-600 bg-green-600 text-white"
          : "border-gray-200 bg-white text-gray-700 hover:bg-gray-100"
      }`}
      title={label}
    >
      {label}
    </button>
  );
}

const numberingOptions = [
  { value: "decimal", label: "১, ২, ৩ — বাংলা সংখ্যা" },
  { value: "decimal-en", label: "1, 2, 3 — English Numbers" },
  { value: "bengali-alpha", label: "ক, খ, গ — বাংলা বর্ণ" },
  { value: "lower-alpha", label: "a, b, c — English Letters" },
  { value: "upper-alpha", label: "A, B, C — Capital Letters" },
  { value: "lower-roman", label: "i, ii, iii — Roman" },
  { value: "upper-roman", label: "I, II, III — Roman" },
  { value: "arabic-abjad", label: "(ا), (ب), (ج) — Arabic Letters" },
  { value: "arabic-decimal", label: "١, ٢, ٣ — Arabic Numbers" },
];

export default function QuestionEditor({
  content = "",
  onChange,
  editable = true,
}: QuestionEditorProps) {
  const [pageCount, setPageCount] = useState(1);

  // A4 পেজের মার্জিন: ০ থেকে ১৪ মিমি
  const [pageMargin, setPageMargin] = useState(14);
  const [paragraphBorderColor, setParagraphBorderColor] = useState("#334155");
  const [paragraphBorderWidth, setParagraphBorderWidth] = useState(1.5);

  const editor = useEditor({
    immediatelyRender: false,

    extensions: [
      // Tiptap v3 StarterKit-এর built-in Link ও Underline বন্ধ; নিচে আলাদাভাবে configure করা আছে।
      StarterKit.configure({
        link: false,
        underline: false,
      }),
      Underline,
      TextStyle,
      WordStylePreservation,
      QuestionFont,
      QuestionOrderedList,
      QuestionLineSpacing,
      Color,

      Highlight.configure({
        multicolor: true,
      }),

      TextAlign.configure({
        types: ["heading", "paragraph"],
      }),

      Table.configure({
        resizable: true,
      }),

      TableRow,
      TableHeader,
      TableCell,
      Image,

      Link.configure({
        openOnClick: false,
        autolink: true,
      }),

      Placeholder.configure({
        placeholder:
          "এখানে প্রশ্ন লিখুন অথবা Word থেকে Copy-Paste করুন...",
      }),

      Subscript,
      Superscript,
      TextDirection,
      QuestionTextBorder,
      QuestionParagraphBorder,
      QuestionTableDirection,
      QuestionKeyboard,
    ],

    content,
    editable,

    editorProps: {
      attributes: {
        class: "question-editor-content outline-none",
        spellcheck: "false",
      },

      // Word থেকে Paste করার সময় HTML Normalize
      transformPastedHTML: (html) => normalizeWordPaste(html),
    },

    onUpdate: ({ editor }) => {
      onChange?.(editor.getHTML(), editor.getJSON());
    },
  });

  // বাইরের content পরিবর্তন হলে Editor-এ আপডেট
  useEffect(() => {
    if (!editor) return;

    const nextContent = content || "<p></p>";

    if (editor.getHTML() !== nextContent) {
      editor.commands.setContent(nextContent);
    }
  }, [editor, content]);

  // A4 পৃষ্ঠা সংখ্যা গণনা
  useEffect(() => {
    if (!editor) return;

    const element = editor.view.dom;

    const updatePageCount = () => {
      const height = element.scrollHeight;
      const pages = Math.max(1, Math.ceil(height / A4_HEIGHT_PX));

      setPageCount(pages);
    };

    updatePageCount();

    const resizeObserver = new ResizeObserver(updatePageCount);
    resizeObserver.observe(element);

    const mutationObserver = new MutationObserver(updatePageCount);

    mutationObserver.observe(element, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
    });

    window.addEventListener("resize", updatePageCount);

    return () => {
      resizeObserver.disconnect();
      mutationObserver.disconnect();
      window.removeEventListener("resize", updatePageCount);
    };
  }, [editor]);

  if (!editor) {
    return (
      <div className="rounded-xl border bg-white p-8 text-center text-gray-500">
        Editor লোড হচ্ছে...
      </div>
    );
  }

  // RTL / LTR
  const setDirection = (direction: "ltr" | "rtl") => {
    editor
      .chain()
      .focus()
      .updateAttributes("paragraph", { dir: direction })
      .updateAttributes("heading", { dir: direction })
      .updateAttributes("bulletList", { dir: direction })
      .updateAttributes("orderedList", { dir: direction })
      .updateAttributes("listItem", { dir: direction })
      .run();
  };

  // Line Spacing
  const applyLineSpacing = (spacing: string) => {
    editor
      .chain()
      .focus()
      .updateAttributes("paragraph", { lineHeight: spacing })
      .updateAttributes("heading", { lineHeight: spacing })
      .updateAttributes("listItem", { lineHeight: spacing })
      .run();
  };

  // Table Insert
  const insertTable = () => {
    editor
      .chain()
      .focus()
      .insertTable({
        rows: 3,
        cols: 3,
        withHeaderRow: true,
      })
      .run();
  };

  // Numbering নির্বাচন
  const applyNumbering = (style: string) => {
    if (!editor.isActive("orderedList")) {
      editor.chain().focus().toggleOrderedList().run();
    }

    editor
      .chain()
      .focus()
      .updateAttributes("orderedList", {
        listStyle: style,
      })
      .run();
  };

  // Font নির্বাচন
  const applyFont = (fontFamily: string) => {
    editor
      .chain()
      .focus()
      .setMark("textStyle", { fontFamily })
      .run();
  };

  // Font Size
  const applyFontSize = (fontSize: string) => {
    editor.chain().focus().setMark("textStyle", { fontSize }).run();
  };

  // নির্বাচিত এক বা একাধিক paragraph-এ border প্রয়োগ।
  const applyParagraphBorder = (sides: Array<"top" | "bottom" | "left" | "right">) => {
    const borderValue = sides.length
      ? sides.map((side) => `border-${side}: ${paragraphBorderWidth}px solid ${paragraphBorderColor}`).join("; ") + "; padding: 5px 8px; box-sizing: border-box; width: 100%;"
      : null;

    editor.chain().focus().command(({ tr, state }) => {
      const { selection } = state;
      const paragraphPositions = new Set<number>();

      if (selection.empty) {
        for (let depth = selection.$from.depth; depth >= 0; depth--) {
          if (selection.$from.node(depth).type.name === "paragraph") {
            paragraphPositions.add(selection.$from.before(depth));
            break;
          }
        }
      } else {
        state.doc.nodesBetween(selection.from, selection.to, (node, pos) => {
          if (node.type.name === "paragraph") paragraphPositions.add(pos);
        });
      }

      paragraphPositions.forEach((pos) => {
        const node = tr.doc.nodeAt(pos);
        if (node?.type.name === "paragraph") {
          tr.setNodeMarkup(pos, undefined, { ...node.attrs, paragraphBorder: borderValue });
        }
      });
      return paragraphPositions.size > 0;
    }).run();
  };

  return (
    <div className="w-full overflow-visible rounded-xl border border-gray-200 bg-white shadow-sm">

      {/* Sticky Main Toolbar */}
      <div className="question-toolbar sticky top-14 z-30 border-b border-gray-200 bg-white shadow-md dark:border-gray-700 dark:bg-gray-900 md:top-0">

        {/* Font এবং Page Margin Toolbar */}
        <div className="flex flex-wrap items-center gap-2 border-b border-gray-200 p-3 dark:border-gray-700">

          <select
            title="Font নির্বাচন"
            defaultValue="Noto Serif Bengali, serif"
            disabled={!editable}
            onChange={(e) => applyFont(e.target.value)}
            className="max-w-44 rounded-md border border-gray-300 bg-white px-2 py-2 text-sm text-gray-800"
          >
            <optgroup label="বাংলা ফন্ট">
              <option value="Kalpurush, 'Noto Serif Bengali', serif">
                কালপুরুষ (Kalpurush)
              </option>

              <option value="Noto Serif Bengali, serif">
                Noto Serif Bengali
              </option>

              <option value="Noto Sans Bengali, sans-serif">
                Noto Sans Bengali
              </option>

              <option value="Hind Siliguri, sans-serif">
                Hind Siliguri
              </option>

              <option value="SolaimanLipi, 'Noto Sans Bengali', sans-serif">
                SolaimanLipi
              </option>
            </optgroup>

            <optgroup label="আরবি ফন্ট">
              <option value="Sakkal Majalla, Amiri, 'Noto Naskh Arabic', serif">
                Sakkal Majalla / Amiri fallback
              </option>

              <option value="Andalus, Amiri, 'Noto Naskh Arabic', serif">
                Andalus / Amiri fallback
              </option>

              <option value="Arabic Typesetting, Amiri, 'Noto Naskh Arabic', serif">
                Arabic Typesetting / Amiri fallback
              </option>

              <option value="Amiri, 'Noto Naskh Arabic', serif">
                Amiri
              </option>

              <option value="'Noto Naskh Arabic', serif">
                Noto Naskh Arabic
              </option>

              <option value="'Scheherazade New', 'Noto Naskh Arabic', serif">
                Scheherazade New
              </option>

              <option value="Lateef, 'Noto Naskh Arabic', serif">
                Lateef
              </option>
            </optgroup>

            <optgroup label="উর্দু ফন্ট">
              <option value="'Jameel Noori Nastaleeq', 'Noto Nastaliq Urdu', serif">
                Jameel Noori Nastaleeq / Noto fallback
              </option>

              <option value="'Noto Nastaliq Urdu', serif">
                Noto Nastaliq Urdu
              </option>
            </optgroup>

            <optgroup label="সাধারণ ফন্ট">
              <option value="Arial, sans-serif">Arial</option>
            </optgroup>
          </select>

          <select
            title="Font Size"
            defaultValue="16px"
            disabled={!editable}
            onChange={(e) => applyFontSize(e.target.value)}
            className="w-20 rounded-md border border-gray-300 bg-white px-2 py-2 text-sm text-gray-800"
          >
            <option value="12px">12</option>
            <option value="14px">14</option>
            <option value="16px">16</option>
            <option value="18px">18</option>
            <option value="20px">20</option>
            <option value="24px">24</option>
            <option value="28px">28</option>
            <option value="32px">32</option>
          </select>

          {/* A4 Page Margin Control */}
          <label className="flex flex-wrap items-center gap-2 rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700">
            <span className="font-medium">পেজ মার্জিন</span>

            <input
              type="range"
              min="0"
              max="14"
              step="1"
              value={pageMargin}
              disabled={!editable}
              onChange={(e) =>
                setPageMargin(Number(e.target.value))
              }
              className="w-24 cursor-pointer accent-green-600"
              title="০ থেকে ১৪ মিমি পর্যন্ত পেজ মার্জিন"
            />

            <span className="min-w-12 font-semibold text-green-700">
              {pageMargin} মিমি
            </span>
          </label>
        </div>

        {/* Formatting Toolbar */}
        <div className="flex flex-nowrap items-center gap-2 overflow-x-auto whitespace-nowrap p-3">

          {/* Alignment */}
          <ToolButton
            editor={editor}
            label="Align Left"
            onClick={() =>
              editor.chain().focus().setTextAlign("left").run()
            }
          />

          <ToolButton
            editor={editor}
            label="Center"
            onClick={() =>
              editor.chain().focus().setTextAlign("center").run()
            }
          />

          <ToolButton
            editor={editor}
            label="Align Right"
            onClick={() =>
              editor.chain().focus().setTextAlign("right").run()
            }
          />

          <ToolButton
            editor={editor}
            label="Justify"
            onClick={() =>
              editor.chain().focus().setTextAlign("justify").run()
            }
          />

          {/* Bold */}
          <ToolButton
            editor={editor}
            label="B"
            active={editor.isActive("bold")}
            onClick={() =>
              editor.chain().focus().toggleBold().run()
            }
          />

          {/* Italic */}
          <ToolButton
            editor={editor}
            label="I"
            active={editor.isActive("italic")}
            onClick={() =>
              editor.chain().focus().toggleItalic().run()
            }
          />

          {/* Underline */}
          <ToolButton
            editor={editor}
            label="U"
            active={editor.isActive("underline")}
            onClick={() =>
              editor.chain().focus().toggleUnderline().run()
            }
          />

          {/* RTL / LTR */}
          <ToolButton
            editor={editor}
            label="RTL →"
            onClick={() => setDirection("rtl")}
          />

          <ToolButton
            editor={editor}
            label="← LTR"
            onClick={() => setDirection("ltr")}
          />

          {/* Line Spacing */}
          <select
            title="Line Spacing"
            defaultValue="1.9"
            disabled={!editable}
            onChange={(e) => applyLineSpacing(e.target.value)}
            className="shrink-0 rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700"
          >
            <option value="1">Line 1.0</option>
            <option value="1.15">Line 1.15</option>
            <option value="1.5">Line 1.5</option>
            <option value="1.8">Line 1.8</option>
            <option value="1.9">Line 1.9</option>
            <option value="2">Line 2.0</option>
            <option value="2.5">Line 2.5</option>
          </select>

 <ToolButton
            editor={editor}
            label="Text Border"
            active={editor.isActive("questionTextBorder")}
            onClick={() => editor.chain().focus().toggleMark("questionTextBorder").run()}
          />

          {/* Paragraph Border controls */}
          <div className="flex shrink-0 flex-wrap items-center gap-1 rounded-md border border-gray-300 bg-white p-1">
            <span className="px-2 text-xs font-semibold text-gray-700">Paragraph Border</span>
            <ToolButton editor={editor} label="উপরে" onClick={() => applyParagraphBorder(["top"])} />
            <ToolButton editor={editor} label="নিচে" onClick={() => applyParagraphBorder(["bottom"])} />
            <ToolButton editor={editor} label="বামে" onClick={() => applyParagraphBorder(["left"])} />
            <ToolButton editor={editor} label="ডানে" onClick={() => applyParagraphBorder(["right"])} />
            <ToolButton editor={editor} label="চারদিকে" onClick={() => applyParagraphBorder(["top", "bottom", "left", "right"])} />
            <ToolButton editor={editor} label="উপরে-নিচে" onClick={() => applyParagraphBorder(["top", "bottom"])} />
            <ToolButton editor={editor} label="বর্ডার সরান" onClick={() => applyParagraphBorder([])} />
            <input type="color" aria-label="Paragraph border color" title="বর্ডারের রং" disabled={!editable} value={paragraphBorderColor} onChange={(event) => setParagraphBorderColor(event.target.value)} className="h-8 w-9 cursor-pointer rounded border border-gray-300 p-0.5" />
            <select aria-label="Paragraph border thickness" title="বর্ডারের পুরুত্ব" disabled={!editable} value={paragraphBorderWidth} onChange={(event) => setParagraphBorderWidth(Number(event.target.value))} className="rounded border border-gray-300 bg-white px-2 py-1 text-xs text-gray-700">
              <option value={1}>পাতলা</option><option value={1.5}>মাঝারি</option><option value={2}>মোটা</option><option value={3}>আরও মোটা</option>
            </select>
          </div>
          
          {/* Remaining Formatting Options */}
          <ToolButton
            editor={editor}
            label="S"
            active={editor.isActive("strike")}
            onClick={() =>
              editor.chain().focus().toggleStrike().run()
            }
          />

          <ToolButton
            editor={editor}
            label="H1"
            active={editor.isActive("heading", { level: 1 })}
            onClick={() =>
              editor.chain().focus().toggleHeading({ level: 1 }).run()
            }
          />

          <ToolButton
            editor={editor}
            label="H2"
            active={editor.isActive("heading", { level: 2 })}
            onClick={() =>
              editor.chain().focus().toggleHeading({ level: 2 }).run()
            }
          />

          <ToolButton
            editor={editor}
            label="P"
            active={editor.isActive("paragraph")}
            onClick={() =>
              editor.chain().focus().setParagraph().run()
            }
          />

          <ToolButton
            editor={editor}
            label="• List"
            active={editor.isActive("bulletList")}
            onClick={() =>
              editor.chain().focus().toggleBulletList().run()
            }
          />

          <select
            title="Numbering নির্বাচন"
            defaultValue=""
            disabled={!editable}
            onChange={(e) => {
              if (e.target.value) {
                applyNumbering(e.target.value);
                e.target.value = "";
              }
            }}
            className="shrink-0 rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700"
          >
            <option value="" disabled>
              Numbering
            </option>

            {numberingOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>

          <ToolButton
            editor={editor}
            label="Quote"
            active={editor.isActive("blockquote")}
            onClick={() =>
              editor.chain().focus().toggleBlockquote().run()
            }
          />

          <ToolButton
            editor={editor}
            label="Sub"
            active={editor.isActive("subscript")}
            onClick={() =>
              editor.chain().focus().toggleSubscript().run()
            }
          />

          <ToolButton
            editor={editor}
            label="Super"
            active={editor.isActive("superscript")}
            onClick={() =>
              editor.chain().focus().toggleSuperscript().run()
            }
          />

          <ToolButton
            editor={editor}
            label="Highlight"
            active={editor.isActive("highlight")}
            onClick={() =>
              editor.chain().focus().toggleHighlight().run()
            }
          />

          <ToolButton
            editor={editor}
            label="Table"
            onClick={insertTable}
          />

          <ToolButton
            editor={editor}
            label="Undo"
            onClick={() =>
              editor.chain().focus().undo().run()
            }
          />

          <ToolButton
            editor={editor}
            label="Redo"
            onClick={() =>
              editor.chain().focus().redo().run()
            }
          />

          <label className="flex shrink-0 cursor-pointer items-center gap-2 rounded-md border bg-white px-3 py-2 text-sm text-gray-700">
            Text Color

            <input
              type="color"
              title="Text Color"
              disabled={!editable}
              onChange={(event) =>
                editor
                  .chain()
                  .focus()
                  .setColor(event.target.value)
                  .run()
              }
            />
          </label>
        </div>

        {/* Table Editing Toolbar */}
        {editor.isActive("table") && (
          <div className="flex flex-nowrap gap-2 overflow-x-auto border-t border-gray-200 bg-green-50 p-3">

            <ToolButton
              editor={editor}
              label="Add Row"
              onClick={() =>
                editor.chain().focus().addRowAfter().run()
              }
            />

            <ToolButton
              editor={editor}
              label="Add Column"
              onClick={() =>
                editor.chain().focus().addColumnAfter().run()
              }
            />

            <ToolButton
              editor={editor}
              label="Delete Row"
              onClick={() =>
                editor.chain().focus().deleteRow().run()
              }
            />

            <ToolButton
              editor={editor}
              label="Delete Column"
              onClick={() =>
                editor.chain().focus().deleteColumn().run()
              }
            />

            <ToolButton
              editor={editor}
              label="Delete Table"
              onClick={() =>
                editor.chain().focus().deleteTable().run()
              }
            />
          </div>
        )}
      </div>

      {/* A4 Editor Area */}
      <div
        className="question-editor-viewport overflow-x-auto bg-gray-200 p-3 sm:p-5"
        style={
          {
            "--question-page-margin": `${pageMargin}mm`,
          } as CSSProperties
        }
      >
        <EditorContent editor={editor} />
      </div>

      {/* Page Information */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t bg-gray-50 px-4 py-3 text-sm">
        <div className="flex items-center gap-2 text-gray-600">
          <span className="inline-block h-3 w-3 rounded-sm border border-gray-400 bg-white" />
          <span>A4 পৃষ্ঠা</span>
        </div>

        <div className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 font-semibold text-blue-700">
          মোট {pageCount} পৃষ্ঠা
        </div>
      </div>

      <div className="flex items-center justify-between border-t bg-white px-4 py-2 text-xs text-gray-500">
        <span>বাংলা | العربية | اردو | English</span>
        <span>Rich Text Editor</span>
      </div>

      <style jsx global>{`
        .question-editor-viewport .ProseMirror {
          width: 210mm;
          min-width: 210mm;
          min-height: 297mm;
          box-sizing: border-box;
          margin: 0 auto;
          padding: var(--question-page-margin, 14mm);
          color: #1f2937;
          font-size: 16px;
          font-family: "Noto Serif Bengali", serif;
          line-height: 1.9;
          outline: none;
          overflow-wrap: anywhere;

          background-color: #ffffff;
          background-image: linear-gradient(
            to bottom,
            #ffffff 0,
            #ffffff calc(100% - 2px),
            #94a3b8 calc(100% - 2px),
            #94a3b8 100%
          );
          background-size: 100% 297mm;
          background-repeat: repeat-y;

          box-shadow: 0 2px 8px rgba(0, 0, 0, 0.16);
        }

        .question-editor-content p {
          margin: 0 0 10px;
        }

        .question-editor-content p[data-paragraph-border] {
          width: 100%;
          box-sizing: border-box;
          break-inside: avoid;
        }

        .question-editor-content h1 {
          font-size: 1.8rem;
          font-weight: 700;
          margin: 18px 0;
        }

        .question-editor-content h2 {
          font-size: 1.4rem;
          font-weight: 700;
          margin: 15px 0;
        }

        /* Bullet List */
        .question-editor-content ul {
          list-style: disc;
          padding-inline-start: 28px;
          padding-inline-end: 0;
          margin: 10px 0;
        }

        /* Numbered List */
        .question-editor-content ol {
          padding-inline-start: 32px;
          padding-inline-end: 0;
          margin: 10px 0;
        }

        /* RTL Lists */
        .question-editor-content ul[dir="rtl"],
        .question-editor-content ol[dir="rtl"] {
          direction: rtl;
          text-align: start;
        }

        /* LTR Lists */
        .question-editor-content ul[dir="ltr"],
        .question-editor-content ol[dir="ltr"] {
          direction: ltr;
          text-align: start;
        }

        .question-editor-content li[dir="rtl"] {
          direction: rtl;
          text-align: start;
        }

        .question-editor-content li[dir="ltr"] {
          direction: ltr;
          text-align: start;
        }

        /* Bengali Numbering */
        .question-editor-content ol[data-list-style="decimal"] {
          list-style-type: bengali-decimal;
        }

        .question-editor-content ol[data-list-style="decimal-en"] {
          list-style-type: decimal;
        }

        .question-editor-content ol[data-list-style="bengali-alpha"] {
          list-style-type: bengali-alpha;
        }

        .question-editor-content ol[data-list-style="lower-alpha"] {
          list-style-type: lower-alpha;
        }

        .question-editor-content ol[data-list-style="upper-alpha"] {
          list-style-type: upper-alpha;
        }

        .question-editor-content ol[data-list-style="lower-roman"] {
          list-style-type: lower-roman;
        }

        .question-editor-content ol[data-list-style="upper-roman"] {
          list-style-type: upper-roman;
        }

        .question-editor-content ol[data-list-style="arabic-abjad"] {
          list-style-type: arabic-abjad;
        }

        .question-editor-content ol[data-list-style="arabic-decimal"] {
          list-style-type: arabic-decimal;
        }

        @counter-style bengali-decimal {
          system: numeric;
          symbols: "০" "১" "২" "৩" "৪" "৫" "৬" "৭" "৮" "৯";
          suffix: ". ";
        }

        @counter-style bengali-alpha {
          system: alphabetic;
          symbols: "ক" "খ" "গ" "ঘ" "ঙ" "চ" "ছ" "জ" "ঝ" "ঞ" "ট" "ঠ" "ড" "ঢ" "ণ" "ত" "থ" "দ" "ধ" "ন" "প" "ফ" "ব" "ভ" "ম" "য" "র" "ল" "শ" "ষ" "স" "হ";
          suffix: ". ";
        }

        @counter-style arabic-abjad {
          system: alphabetic;
          symbols: "ا" "ب" "ج" "د" "ه" "و" "ز" "ح" "ط" "ي" "ك" "ل" "م" "ن" "س" "ع" "ف" "ص" "ق" "ر" "ش" "ت" "ث" "خ" "ذ" "ض" "ظ" "غ";
          prefix: "(";
          suffix: ") ";
        }

        @counter-style arabic-decimal {
          system: numeric;
          symbols: "٠" "١" "٢" "٣" "٤" "٥" "٦" "٧" "٨" "٩";
          suffix: ". ";
        }

        .question-editor-content blockquote {
          border-left: 3px solid #16a34a;
          padding-left: 14px;
          margin: 12px 0;
          color: #64748b;
        }

        /* Word Table: source width, borders, cell padding ও alignment অক্ষত রেখে A4-এ সীমাবদ্ধ */
        .question-editor-content table {
          border-collapse: collapse;
          border-spacing: 0;
          width: auto;
          max-width: 100%;
          min-width: 0;
          margin: 8px 0;
          table-layout: auto;
          box-sizing: border-box;
        }

        .question-editor-content .tableWrapper {
          width: 100%;
          max-width: 100%;
          overflow-x: auto;
        }

        /* Word-এর table direction এবং cell-এর text direction পৃথকভাবে বজায় থাকবে। */
        .question-editor-content table[dir="rtl"] { direction: rtl; }
        .question-editor-content table[dir="ltr"] { direction: ltr; }
        .question-editor-content tr[dir="rtl"],
        .question-editor-content td[dir="rtl"],
        .question-editor-content th[dir="rtl"] { direction: rtl; }
        .question-editor-content tr[dir="ltr"],
        .question-editor-content td[dir="ltr"],
        .question-editor-content th[dir="ltr"] { direction: ltr; }

        .question-editor-content td,
        .question-editor-content th {
          border: 1px solid #9ca3af;
          vertical-align: top;
          min-width: 0;
          max-width: 100%;
          padding: 3px 5px;
          overflow-wrap: break-word;
          word-break: normal;
          box-sizing: border-box;
        }

        .question-editor-content td > p,
        .question-editor-content th > p {
          margin: 0 0 3px;
        }

        .question-editor-content td > p:last-child,
        .question-editor-content th > p:last-child {
          margin-bottom: 0;
        }

        .question-editor-content th {
          background: #f3f4f6;
          font-weight: 700;
        }

        .question-editor-content img {
          max-width: 100%;
          height: auto;
        }

        /* Direction আলাদা থাকবে, Alignment আলাদা থাকবে */
        .question-editor-content [dir="rtl"] {
          direction: rtl;
        }

        .question-editor-content [dir="ltr"] {
          direction: ltr;
        }

        .question-editor-content mark {
          background: #fef08a;
        }

        .question-editor-content p.is-editor-empty:first-child::before {
          content: attr(data-placeholder);
          float: left;
          color: #9ca3af;
          pointer-events: none;
          height: 0;
        }

        .question-editor-content .is-empty::before {
          color: #9ca3af;
        }

        @media print {
          .question-toolbar {
            display: none !important;
          }

          .question-editor-viewport {
            overflow: visible !important;
            padding: 0 !important;
            background: white !important;
          }

          .question-editor-viewport .ProseMirror {
            width: 210mm;
            min-width: 210mm;
            box-shadow: none;
            margin: 0;
          }

          .question-editor-content table {
            max-width: 100%;
            break-inside: auto;
          }
        }
      `}</style>
    </div>
  );
}
