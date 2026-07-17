import React from "react";
import { FormControl, FormField, FormLabel, FormMessage } from "./ui/form";
import { Input } from "./ui/input";
import { z } from "zod";
import { authFormSchema } from "@/lib/validation/auth";
import { Control, FieldPath } from "react-hook-form";

const formSchema = authFormSchema("sign-up");

declare interface CustomFieldProps {
  control: Control<z.infer<typeof formSchema>>;
  name: FieldPath<z.infer<typeof formSchema>>;
  label: string;
  placeholder: string;
}

const CustomField = ({
  control,
  name,
  label,
  placeholder,
}: CustomFieldProps) => {
  return (
    <div>
      <FormField
        control={control}
        name={name}
        render={({ field }) => (
          <div className="form-item">
            <FormLabel className="form-label">{label}</FormLabel>
            <div className="flex w-full flex-col">
              <FormControl>
                <Input
                  id={name}
                  placeholder={placeholder}
                  className="input-class"
                  type={
                    name === "password" || name === "ssn"
                      ? "password"
                      : name === "email"
                        ? "email"
                        : name === "dob"
                          ? "date"
                          : "text"
                  }
                  autoComplete={name === "ssn" ? "off" : undefined}
                  {...field}
                />
              </FormControl>
              <FormMessage className="form-message" />
            </div>
          </div>
        )}
      />
    </div>
  );
};

export default CustomField;
