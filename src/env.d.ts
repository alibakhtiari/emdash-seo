/// <reference path="../.astro/types.d.ts" />
/// <reference types="astro/client" />

type AstroComponentLike = (_props: Record<string, unknown>) => unknown;

declare module "emdash/ui" {
  export const Image: AstroComponentLike;
  export const Media: AstroComponentLike;
  export const PortableText: AstroComponentLike;
  export const Blocks: AstroComponentLike;
  export const WidgetArea: AstroComponentLike;
  export const emdashComponents: Record<string, AstroComponentLike>;
  export const EmDashHead: AstroComponentLike;
  export const EmDashBodyStart: AstroComponentLike;
  export const EmDashBodyEnd: AstroComponentLike;
  export type PortableTextBlock = import("emdash").PortableTextBlock;
}

declare module "emdash/ui/comments" {
  export const Comments: AstroComponentLike;
  export const CommentForm: AstroComponentLike;
}

declare module "emdash/ui/search" {
  const LiveSearch: AstroComponentLike;
  export default LiveSearch;
}
