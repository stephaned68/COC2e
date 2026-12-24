/// <reference types="astro/client" />
/// <reference types="astro/astro-jsx" />

declare namespace astroHTML.JSX {
  interface IntrinsicElements {
    button: Omit<ButtonHTMLAttributes, 'type'> & {
      type?: 'submit' | 'reset' | 'button' | 'roll' | 'action' | null;
    };
    span: HTMLAttributes & {
      name?: string;
    };
    img: ImgHTMLAttributes & {
      name?: string;
    };
    rolltemplate: HTMLAttributes;
  }
}
