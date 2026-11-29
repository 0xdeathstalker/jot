import * as React from "react"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import type { AuthUser } from "@/hooks/use-auth-user"

// Action Panel > Account… (docs/plans/account-dialog.md): who is signed in, and Sign out.
// Mount it only while open.
export function AccountDialog({
  user,
  signingOut,
  onSignOut,
  onOpenChange,
}: {
  user: AuthUser
  signingOut: boolean
  onSignOut: () => void
  onOpenChange: (open: boolean) => void
}) {
  // Google's picture; offline or missing, the name's first letter instead of a broken image.
  const [pictureFailed, setPictureFailed] = React.useState(false)
  const name = user.name || user.email

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Account</DialogTitle>
          <DialogDescription className="sr-only">The account signed in to Jot.</DialogDescription>
        </DialogHeader>
        <div className="flex items-center gap-3">
          {user.image && !pictureFailed ? (
            <img
              src={user.image}
              alt=""
              referrerPolicy="no-referrer"
              className="size-10 shrink-0 rounded-full"
              onError={() => setPictureFailed(true)}
            />
          ) : (
            <span
              aria-hidden="true"
              className="flex size-10 shrink-0 items-center justify-center rounded-full bg-muted text-base font-medium uppercase"
            >
              {name.charAt(0)}
            </span>
          )}
          <span className="flex min-w-0 flex-col">
            <span className="truncate font-medium">{name}</span>
            {user.name && (
              <span className="truncate text-sm text-muted-foreground">{user.email}</span>
            )}
          </span>
        </div>
        <DialogFooter>
          <Button variant="destructive" disabled={signingOut} onClick={onSignOut}>
            Sign out
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
