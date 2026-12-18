import type { Save } from "../../types/mill.ts";
export function submission(save: Save) {
  function form(
    path: string,
    build: (data: FormData) => object,
    reset = false,
  ) {
    return async (e: React.SyntheticEvent<HTMLFormElement>) => {
      e.preventDefault();
      const target = e.currentTarget;
      if ((await save(path, build(new FormData(target)))) && reset)
        target.reset();
    };
  }
  return form;
}
