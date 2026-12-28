import type { ReactNode } from "react";
import { X } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from "@/components/ui/drawer";
import { useIsMobile } from "@/hooks/use-mobile";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  hero?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  returnFocusId?: string | undefined;
};

/** Centred window on tablet and desktop, bottom drawer on phones. Focus is trapped and returns to the opener. */
export function Modal({
  open,
  onOpenChange,
  title,
  description,
  hero,
  children,
  footer,
  returnFocusId,
}: Props) {
  // Send focus back to the control that opened the window, also when a route change opened it.
  const back = (e: Event) => {
    const el = returnFocusId ? document.getElementById(returnFocusId) : null;
    if (el) {
      e.preventDefault();
      el.focus();
    }
  };
  const mobile = useIsMobile();
  const head = (T: typeof DialogTitle, D: typeof DialogDescription) => (
    <div className={hero ? "modal-head has-hero" : "modal-head"}>
      {hero}
      <T className="modal-title">{title}</T>
      <D className={description ? "modal-desc" : "sr-only"}>{description ?? title}</D>
    </div>
  );
  if (mobile)
    return (
      <Drawer open={open} onOpenChange={onOpenChange} shouldScaleBackground={false}>
        <DrawerContent dir="rtl" className="modal-drawer" onCloseAutoFocus={back}>
          <DrawerClose className="modal-x" aria-label="סגירה">
            <X size={20} />
          </DrawerClose>
          <div className="modal-scroll">
            {head(DrawerTitle as typeof DialogTitle, DrawerDescription as typeof DialogDescription)}
            <div className="modal-body">{children}</div>
          </div>
          {footer && <div className="modal-footer">{footer}</div>}
        </DrawerContent>
      </Drawer>
    );
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        dir="rtl"
        onCloseAutoFocus={back}
        className="modal-dialog flex max-h-[calc(90vh/var(--z,1))] max-w-[560px] flex-col gap-0 overflow-hidden p-0"
      >
        <div className="modal-scroll">
          {head(DialogTitle, DialogDescription)}
          <div className="modal-body">{children}</div>
        </div>
        {footer && <div className="modal-footer">{footer}</div>}
      </DialogContent>
    </Dialog>
  );
}
