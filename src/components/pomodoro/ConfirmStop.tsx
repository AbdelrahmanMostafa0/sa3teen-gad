import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
} from "@/components/ui/dialog";

interface ConfirmStopProps {
  open: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/** Switching mode ends the current run, so ask first. */
const ConfirmStop = ({ open, onConfirm, onCancel }: ConfirmStopProps) => (
  <Dialog open={open} onOpenChange={(next) => !next && onCancel()}>
    <DialogContent className="max-w-md">
      <DialogHeader title="توقف الجلسة دي؟" />
      <div className="space-y-5 p-5">
        <DialogDescription>
          لو غيّرت دلوقتي الجلسة هتقف، ومش هتتحسب من الأربع جلسات.
        </DialogDescription>
        <div className="flex gap-3">
          <Button onClick={onConfirm} className="flex-1">
            وقّفها وغيّر
          </Button>
          <Button variant="outline" onClick={onCancel} className="flex-1">
            كمّل الجلسة
          </Button>
        </div>
      </div>
    </DialogContent>
  </Dialog>
);

export default ConfirmStop;
