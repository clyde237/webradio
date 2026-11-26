"use client";

import { useCallback, useEffect, useState } from "react";

export function useFormValidationHelpers() {
  const [invalidFields, setInvalidFields] = useState<Record<string, boolean>>({});
  const [liveAnnouncement, setLiveAnnouncement] = useState("");

  const syncFieldValidity = useCallback(
    (el: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement, announce = false) => {
      const name = el.name || el.id;
      const isInvalid = !el.validity.valid;
      setInvalidFields((prev) => ({ ...prev, [name]: isInvalid }));
      if (isInvalid) {
        el.classList.add("user-invalid-fallback");
        if (announce) {
          setLiveAnnouncement(`${el.labels?.[0]?.textContent ?? name} : ${el.validationMessage}`);
        }
      } else {
        el.classList.remove("user-invalid-fallback");
        setLiveAnnouncement("");
      }
    },
    []
  );

  const handleInvalidForm = useCallback((form: HTMLFormElement) => {
    const firstInvalid = form.querySelector<
      HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
    >(":invalid");
    const controls = Array.from(form.elements).filter(
      (el): el is HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement =>
        el instanceof HTMLInputElement ||
        el instanceof HTMLTextAreaElement ||
        el instanceof HTMLSelectElement
    );
    const nextMap: Record<string, boolean> = {};
    for (const control of controls) {
      const invalid = !control.validity.valid;
      nextMap[control.name || control.id] = invalid;
      control.classList.toggle("user-invalid-fallback", invalid);
    }
    setInvalidFields(nextMap);
    firstInvalid?.focus();
  }, []);

  return {
    invalidFields,
    liveAnnouncement,
    syncFieldValidity,
    handleInvalidForm,
  };
}
