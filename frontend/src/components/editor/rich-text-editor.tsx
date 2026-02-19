'use client';

import { useEffect } from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Image from '@tiptap/extension-image';
import Link from '@tiptap/extension-link';
import CodeBlockLowlight from '@tiptap/extension-code-block-lowlight';
import { createLowlight } from 'lowlight';
import { common } from 'lowlight';
import { uploadCourseImage } from '@/lib/api/courses';
import { toast } from 'sonner';
import { API_BASE_URL } from '@/lib/api/api';

interface RichTextEditorProps {
  content: string;
  onChange: (html: string) => void;
  placeholder?: string;
  editable?: boolean;
  className?: string;
}

// Create lowlight instance with common languages
const lowlight = createLowlight(common);

export function RichTextEditor({
  content,
  onChange,
  placeholder = 'Start typing...',
  editable = true,
  className = '',
}: RichTextEditorProps) {
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        codeBlock: false, // Use CodeBlockLowlight instead
      }),
      Image.configure({
        inline: true,
        allowBase64: false,
      }),
      Link.configure({
        openOnClick: false,
        HTMLAttributes: {
          class: 'text-blue-600 underline hover:text-blue-800',
        },
      }),
      CodeBlockLowlight.configure({
        lowlight,
      }),
    ],
    content: content || '',
    editable,
    immediatelyRender: false, // Prevent SSR hydration mismatches
    onUpdate: ({ editor }) => {
      onChange(editor.getHTML());
    },
    editorProps: {
      attributes: {
        class: `prose prose-slate max-w-none focus:outline-none min-h-[200px] p-4 ${className}`,
        'data-placeholder': placeholder,
      },
    },
  });

  // Update editor content when prop changes
  useEffect(() => {
    if (!editor || editor.isDestroyed) return;
    
    const newContent = content || '';
    const currentContent = editor.getHTML();
    
    // Normalize both for comparison (handle empty cases)
    const normalizedNew = newContent.trim();
    const normalizedCurrent = currentContent.trim();
    
    // Check if content is effectively the same
    if (
      (normalizedNew === '' && (normalizedCurrent === '' || normalizedCurrent === '<p></p>')) ||
      normalizedNew === normalizedCurrent
    ) {
      return; // No update needed
    }
    
    // Update content - use a small delay to ensure editor is ready
    const timeoutId = setTimeout(() => {
      if (!editor.isDestroyed && editor) {
        try {
          editor.commands.setContent(newContent, { emitUpdate: false });
        } catch (error) {
          console.error('Error setting editor content:', error);
        }
      }
    }, 50); // Slightly longer delay to ensure editor is fully initialized
    
    return () => clearTimeout(timeoutId);
  }, [content, editor]);

  // Handle image upload
  const handleImageUpload = async (file: File) => {
    // Validate file type
    if (!file.type.match(/^image\/(jpg|jpeg|png|gif|webp)$/)) {
      toast.error('Please select a valid image file (JPG, PNG, GIF, or WebP)');
      return;
    }

    // Validate file size (2MB)
    if (file.size > 2 * 1024 * 1024) {
      toast.error('Image size must be less than 2MB');
      return;
    }

    try {
      const response = await uploadCourseImage(file);
      const imageUrl = `${API_BASE_URL}${response.url}`;

      if (editor) {
        editor.chain().focus().setImage({ src: imageUrl }).run();
      }
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to upload image',
      );
    }
  };

  // Toolbar buttons
  const Toolbar = () => {
    if (!editor || !editable) return null;

    return (
      <div className="flex flex-wrap items-center gap-1 border-b border-slate-200 bg-slate-50 p-2 dark:border-slate-700 dark:bg-slate-800">
        {/* Text formatting */}
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleBold().run()}
          className={`rounded px-2 py-1 text-sm font-semibold hover:bg-slate-200 dark:hover:bg-slate-700 ${
            editor.isActive('bold')
              ? 'bg-slate-300 dark:bg-slate-600'
              : 'bg-transparent'
          }`}
        >
          <strong>B</strong>
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleItalic().run()}
          className={`rounded px-2 py-1 text-sm italic hover:bg-slate-200 dark:hover:bg-slate-700 ${
            editor.isActive('italic')
              ? 'bg-slate-300 dark:bg-slate-600'
              : 'bg-transparent'
          }`}
        >
          <em>I</em>
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleUnderline().run()}
          className={`rounded px-2 py-1 text-sm underline hover:bg-slate-200 dark:hover:bg-slate-700 ${
            editor.isActive('underline')
              ? 'bg-slate-300 dark:bg-slate-600'
              : 'bg-transparent'
          }`}
        >
          <u>U</u>
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleStrike().run()}
          className={`rounded px-2 py-1 text-sm line-through hover:bg-slate-200 dark:hover:bg-slate-700 ${
            editor.isActive('strike')
              ? 'bg-slate-300 dark:bg-slate-600'
              : 'bg-transparent'
          }`}
        >
          <s>S</s>
        </button>

        <div className="mx-1 h-6 w-px bg-slate-300 dark:bg-slate-600" />

        {/* Headings */}
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}
          className={`rounded px-2 py-1 text-sm hover:bg-slate-200 dark:hover:bg-slate-700 ${
            editor.isActive('heading', { level: 1 })
              ? 'bg-slate-300 dark:bg-slate-600'
              : 'bg-transparent'
          }`}
        >
          H1
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
          className={`rounded px-2 py-1 text-sm hover:bg-slate-200 dark:hover:bg-slate-700 ${
            editor.isActive('heading', { level: 2 })
              ? 'bg-slate-300 dark:bg-slate-600'
              : 'bg-transparent'
          }`}
        >
          H2
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
          className={`rounded px-2 py-1 text-sm hover:bg-slate-200 dark:hover:bg-slate-700 ${
            editor.isActive('heading', { level: 3 })
              ? 'bg-slate-300 dark:bg-slate-600'
              : 'bg-transparent'
          }`}
        >
          H3
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleHeading({ level: 4 }).run()}
          className={`rounded px-2 py-1 text-sm hover:bg-slate-200 dark:hover:bg-slate-700 ${
            editor.isActive('heading', { level: 4 })
              ? 'bg-slate-300 dark:bg-slate-600'
              : 'bg-transparent'
          }`}
        >
          H4
        </button>

        <div className="mx-1 h-6 w-px bg-slate-300 dark:bg-slate-600" />

        {/* Lists */}
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleBulletList().run()}
          className={`rounded px-2 py-1 text-sm hover:bg-slate-200 dark:hover:bg-slate-700 ${
            editor.isActive('bulletList')
              ? 'bg-slate-300 dark:bg-slate-600'
              : 'bg-transparent'
          }`}
        >
          • List
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
          className={`rounded px-2 py-1 text-sm hover:bg-slate-200 dark:hover:bg-slate-700 ${
            editor.isActive('orderedList')
              ? 'bg-slate-300 dark:bg-slate-600'
              : 'bg-transparent'
          }`}
        >
          1. List
        </button>

        <div className="mx-1 h-6 w-px bg-slate-300 dark:bg-slate-600" />

        {/* Block elements */}
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleBlockquote().run()}
          className={`rounded px-2 py-1 text-sm hover:bg-slate-200 dark:hover:bg-slate-700 ${
            editor.isActive('blockquote')
              ? 'bg-slate-300 dark:bg-slate-600'
              : 'bg-transparent'
          }`}
        >
          Quote
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleCodeBlock().run()}
          className={`rounded px-2 py-1 text-sm hover:bg-slate-200 dark:hover:bg-slate-700 ${
            editor.isActive('codeBlock')
              ? 'bg-slate-300 dark:bg-slate-600'
              : 'bg-transparent'
          }`}
        >
          Code
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().setHorizontalRule().run()}
          className="rounded px-2 py-1 text-sm hover:bg-slate-200 dark:hover:bg-slate-700"
        >
          ─
        </button>

        <div className="mx-1 h-6 w-px bg-slate-300 dark:bg-slate-600" />

        {/* Links */}
        <button
          type="button"
          onClick={() => {
            const url = window.prompt('Enter URL:');
            if (url) {
              editor.chain().focus().setLink({ href: url }).run();
            }
          }}
          className={`rounded px-2 py-1 text-sm hover:bg-slate-200 dark:hover:bg-slate-700 ${
            editor.isActive('link')
              ? 'bg-slate-300 dark:bg-slate-600'
              : 'bg-transparent'
          }`}
        >
          Link
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().unsetLink().run()}
          disabled={!editor.isActive('link')}
          className="rounded px-2 py-1 text-sm hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          Unlink
        </button>

        {/* Image upload */}
        <label className="cursor-pointer rounded px-2 py-1 text-sm hover:bg-slate-200 dark:hover:bg-slate-700">
          <input
            type="file"
            accept="image/jpeg,image/jpg,image/png,image/gif,image/webp"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) {
                void handleImageUpload(file);
              }
            }}
          />
          📷 Image
        </label>

        <div className="mx-1 h-6 w-px bg-slate-300 dark:bg-slate-600" />

        {/* Undo/Redo */}
        <button
          type="button"
          onClick={() => editor.chain().focus().undo().run()}
          disabled={!editor.can().undo()}
          className="rounded px-2 py-1 text-sm hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          ↶ Undo
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().redo().run()}
          disabled={!editor.can().redo()}
          className="rounded px-2 py-1 text-sm hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          ↷ Redo
        </button>
      </div>
    );
  };

  return (
    <div className="rounded-lg border border-slate-300 bg-white dark:border-slate-700 dark:bg-slate-900">
      {editable && <Toolbar />}
      <EditorContent
        editor={editor}
        className="min-h-[200px] rounded-b-lg"
      />
    </div>
  );
}
