// Native modal focus handling keeps the underlying viewer or form intact.
export function ask(
  title: string,
  message: string,
  action: string,
  destructive = false,
) {
  return new Promise<boolean>((resolve) => {
    const dialog = document.createElement("dialog");
    dialog.className = "confirmation";
    dialog.setAttribute("aria-labelledby", "confirm-title");
    dialog.setAttribute("aria-describedby", "confirm-message");
    const heading = document.createElement("h2");
    heading.id = "confirm-title";
    heading.textContent = title;
    const body = document.createElement("p");
    body.id = "confirm-message";
    body.textContent = message;
    const actions = document.createElement("div");
    const cancel = document.createElement("button");
    cancel.className = "secondary";
    cancel.textContent = "Отмена";
    cancel.autofocus = true;
    cancel.onclick = () => dialog.close();
    const accept = document.createElement("button");
    accept.className = destructive ? "primary destructive" : "primary";
    accept.textContent = action;
    accept.onclick = () => dialog.close("accept");
    actions.append(cancel, accept);
    dialog.append(heading, body, actions);
    dialog.onclose = () => {
      dialog.remove();
      resolve(dialog.returnValue === "accept");
    };
    document.body.append(dialog);
    dialog.showModal();
  });
}
