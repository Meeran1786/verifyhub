"use client";

import { startTransition, type FormEvent } from "react";

/**
 * React resets a <form action={...}> after every submit, which would wipe
 * what the person typed when the server sends back a validation error.
 * Submitting through onSubmit keeps their input on screen.
 */
export function keepFormOnSubmit(dispatch: (fd: FormData) => void) {
  return (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(() => dispatch(fd));
  };
}
