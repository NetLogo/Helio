const focusRing = {
  color: "primary",
  class:
    "focus-visible:outline-0 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-netlogo-blue",
} as const;

const mutedWhenDisabled =
  "disabled:bg-neutral-lighter disabled:text-dimmed disabled:opacity-100 aria-disabled:bg-neutral-lighter aria-disabled:text-dimmed aria-disabled:opacity-100";

const focusWithinRing = {
  color: "primary",
  class:
    "has-focus-visible:outline-0 has-focus-visible:ring-2 has-focus-visible:ring-inset has-focus-visible:ring-netlogo-blue",
} as const;

export default defineAppConfig({
  ui: {
    colors: {
      primary: "red",
      secondary: "coral",
      neutral: "neutral",
    },

    container: {
      base: "w-full max-w-(--ui-container) mx-auto px-4 sm:px-6 lg:px-8",
    },

    avatar: {
      slots: {
        root: "bg-neutral-lighter",
      },
    },

    alert: {
      slots: {
        root: "rounded-md px-4 py-3",
      },
      compoundVariants: [
        {
          color: "primary",
          variant: "subtle",
          class: {
            root: "bg-[#E0F5FF] text-netlogo-blue-darker ring-[#CBEFFF]",
          },
        },
        {
          color: "secondary",
          variant: "subtle",
          class: {
            root: "bg-[#FEF6E3] text-netlogo-blue-darker ring-coral-lighter text-coral-darker",
          },
        },
        {
          color: "neutral",
          variant: "subtle",
          class: {
            root: "bg-neutral-lightest text-netlogo-blue-darker ring-neutral-lighter text-neutral-darkest",
          },
        },
        {
          color: "warning",
          variant: "subtle",
          class: {
            root: "bg-warning-lighter/50 text-warning-darker ring-warning-dark/40",
          },
        },
      ],
    },

    badge: {
      slots: {
        base: "rounded-sm font-medium",
      },
      compoundVariants: [
        {
          color: "primary",
          variant: "subtle",
          class: {
            base: "bg-[#E0F5FF] text-netlogo-blue-darker ring-[#CBEFFF]",
          },
        },
        {
          color: "secondary",
          variant: "subtle",
          class: {
            base: "bg-[#FEF6E3] text-netlogo-blue-darker ring-coral-lighter text-coral-darker",
          },
        },
        {
          color: "neutral",
          variant: "subtle",
          class: {
            base: "bg-neutral-lightest text-netlogo-blue-darker ring-neutral-lighter text-neutral-darkest",
          },
        },
      ],
    },

    ...Object.fromEntries(
      ["input", "textarea", "inputMenu", "selectMenu", "inputDate", "inputNumber", "inputTags"].map(
        (component) => {
          return [
            component,
            {
              slots: {
                root: "w-full",
                base: "bg-white",
                input: "text-sm",
              },
              variants: {
                variant: {
                  none: "bg-white",
                  outline: "bg-neutral-darkest/5 focus:bg-neutral-light/5",
                },
                size: {
                  md: {
                    base: "px-3 py-1.5 gap-2 text-sm leading-6",
                    leading: "ps-3",
                    trailing: "pe-3",
                  },
                },
              },
              compoundVariants: [
                { leading: true, size: "md", class: "ps-9" },
                component === "inputTags" ? focusWithinRing : focusRing,
              ],
            },
          ];
        },
      ),
    ),

    select: {
      compoundVariants: [focusRing],
    },

    checkbox: {
      variants: {
        color: {
          primary: {
            base: "bg-neutral-darkest/5",
            indicator: "bg-neutral-darkest",
          },
        },
        variant: {
          card: {
            root: "rounded-md bg-neutral-darkest/5 [&_p:first-of-type]:mb-0",
          },
        },
      },
    },

    tooltip: {
      slots: {
        content: "text-sm p-4 h-fit rounded",
      },
    },

    card: {
      variants: {
        variant: {
          subtle: {
            root: "border border-netlogo-blue-lightest",
            body: "bg-neutral-lightest",
          },
        },
      },
    },

    form: {
      base: "",
    },

    button: {
      slots: {
        base: "hover:cursor-pointer",
      },
      defaultVariants: {
        variant: "solid",
        size: "md",
      },
      variants: {
        size: {
          xs: "px-2 py-1 gap-1 text-xs",
          sm: "px-2.5 py-1 gap-1.5 text-sm",
          md: "px-3 py-1.5 gap-2 text-sm",
          lg: "px-4 py-2 gap-2 text-base",
        },
        variant: {
          link: "p-0",
        },
      },
      compoundVariants: [
        {
          color: "primary",
          variant: "solid",
          class:
            "bg-netlogo-blue text-white hover:bg-netlogo-blue-dark active:bg-netlogo-blue-darker disabled:bg-netlogo-blue aria-disabled:bg-netlogo-blue focus-visible:outline-netlogo-blue",
        },
        ...(["primary", "success", "error"] as const).map((color) => ({
          color,
          variant: "solid" as const,
          loading: false,
          class: mutedWhenDisabled,
        })),
        {
          color: "primary",
          variant: "outline",
          class:
            "ring-netlogo-blue/50 text-netlogo-blue hover:bg-netlogo-blue-lightest active:bg-netlogo-blue-lightest disabled:bg-transparent aria-disabled:bg-transparent focus-visible:ring-2 focus-visible:ring-netlogo-blue",
        },
      ],
    },

    table: {
      slots: {
        base: "mb-0",
        thead: "border-b border-default",
        tbody: "bg-white",
        tr: "hover:bg-neutral-lightest/60",
        th: "px-3 py-2 text-xs font-medium text-muted max-sm:px-2 max-sm:first:ps-0 max-sm:last:pe-0",
        td: "px-3 py-2 text-sm text-default max-sm:px-2 max-sm:first:ps-0 max-sm:last:pe-0",
      },
    },

    modal: {
      slots: {
        header: "justify-between gap-4",
        title: "line-clamp-1 text-ellipsis text-base font-semibold",
        close: "p-2 relative inset-0",
      },
    },

    fileUpload: {
      defaultVariants: {
        color: "primary",
        variant: "outline",
      },
      slots: {
        root: "cursor-pointer group/file ",
        base: "border border-dashed border-accented py-6 px-4",
        icon: "text-2xl text-muted",
        label: "font-medium text-sm",
      },
      compoundVariants: [
        {
          color: "primary",
          variant: "outline",
          class: {
            base: "bg-white hover:bg-neutral-lightest/60 data-[dragging=true]:bg-neutral-lightest",
            file: "group/file",
            fileTrailingButton: "hover:text-error",
          },
        },
        {
          layout: "grid",
          multiple: false,
          class: {
            file: "p-5",
            fileTrailingButton:
              "bg-neutral-lightest hover:bg-error text-dimmed hover:text-white p-0.5 transition-colors",
          },
        },
      ],
    },
    formField: {
      slots: {
        label: "text-sm font-medium leading-normal",
        container: "relative pb-6",
        error: "absolute inset-x-0 bottom-0 mt-0 h-6 truncate text-sm leading-6",
        help: "absolute inset-x-0 bottom-0 mt-0 h-6 truncate text-sm leading-6",
      },
    },

    dropdownMenu: {
      slots: {
        item: "font-normal",
      },
      variants: {
        size: {
          md: {
            label: "px-3 py-2",
            item: "px-3 py-2 rounded-sm",
          },
        },
      },
    },

    navigationMenu: {
      slots: {
        list: "gap-3",
        linkLabel: "text-sm font-medium",
      },
    },
  },
});
