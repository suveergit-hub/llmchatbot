/**
 * Theme wrapper classes exported from the Figma Make design.
 * Keeping them here keeps App.tsx clean and easy to read.
 */
export const DARK_THEME_CLASSES = `bg-[#18181b] text-[#f0f0f3] selection:bg-[#354473]
  [&_[class*='bg-[#']]:bg-[#27272c]
  [&>aside[class][class]]:bg-[#111113]
  [&>aside[aria-label][class][class]]:bg-[#202023]
  [&_footer[class][class]]:bg-[#18181b]
  [&_.bg-white]:bg-[#242427] [&_[class*='hover:bg-white']:hover]:bg-[#303036]
  [&_[class*='text-[#']]:text-[#b8b8c2] [&_.text-slate-600]:text-[#b8b8c2]
  [&_[class*='border-[#']]:border-[#39393f]
  [&_h1]:text-[#fafafa] [&_h2]:text-[#fafafa] [&_h3]:text-[#fafafa] [&_strong]:text-[#f4f4f5]
  [&_textarea]:bg-transparent [&_textarea]:text-[#f0f0f3]
  [&_input]:text-[#f0f0f3] [&_input]:placeholder:text-[#a1a1af]
  [&_textarea]:placeholder:text-[#a1a1af]
  [&_button:hover]:bg-[#34343b]
  [&_button.text-white]:bg-[#a6b7ff] [&_button.text-white]:text-[#171b32]
  [&_button.text-white:hover]:bg-[#c0ccff]
  [&_button.text-white:disabled]:bg-[#3c3c45] [&_button.text-white:disabled]:text-[#bcbcc8]
  [&_button[aria-pressed=true]]:bg-[#30364f]
  [&_button[aria-current=page]]:bg-[#30303a] [&_button[aria-current=page]]:text-[#fafafa]
  [&_button[aria-current=page]_svg]:text-[#afbdff]
  [&_mark]:bg-[#bdcbff] [&_mark]:text-[#1c2340]
  [&_:focus-visible]:ring-[#a6b7ff]
  [&_a>span[class][class]]:bg-[#a6b7ff] [&_a>span[class][class]]:text-[#171b32]`

export const LIGHT_THEME_CLASSES = `bg-[#fafafa] text-[#27272a] selection:bg-[#dce3ff]
  [&_[class*='bg-[#']]:bg-[#f0f0f3] [&_aside[class][class]]:bg-[#f4f4f5]
  [&_footer[class][class]]:bg-[#fafafa]
  [&_[class*='text-[#']]:text-[#5c5c68] [&_[class*='border-[#']]:border-[#dedee5]
  [&_h1]:text-[#202024] [&_h2]:text-[#202024] [&_h3]:text-[#202024] [&_strong]:text-[#202024]
  [&_button:hover]:bg-[#e5e5eb]
  [&_button.text-white]:bg-[#3348ac] [&_button.text-white]:text-white
  [&_button.text-white:hover]:bg-[#293b90]
  [&_button.text-white:disabled]:bg-[#e0e0e7] [&_button.text-white:disabled]:text-[#60606d]
  [&_button[aria-current=page]]:bg-[#e3e6f5] [&_button[aria-current=page]]:text-[#293b90]
  [&_button[aria-pressed=true]]:bg-[#e3e6f5]
  [&_mark]:bg-[#dce3ff] [&_mark]:text-[#202b5c]
  [&_:focus-visible]:ring-[#5266c7]
  [&_a>span[class][class]]:bg-[#3348ac] [&_a>span[class][class]]:text-white`
