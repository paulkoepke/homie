
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "appointments": {
                  Row: {
                    "car_id": string | null,"category": Database["public"]['Enums']["appointment_category"],"created_at": string,"date": string,"household_id": string,"id": string,"note": string,"person_id": string | null,"remind_before": number | null,"repeat_unit": Database["public"]['Enums']["repeat_unit"] | null,"time": string | null,"title": string
                  }
                  ComputedFields: never
                  Insert: {
                    "car_id"?: string | null,"category"?: Database["public"]['Enums']["appointment_category"],"created_at"?: string,"date": string,"household_id"?: string,"id"?: string,"note"?: string,"person_id"?: string | null,"remind_before"?: number | null,"repeat_unit"?: Database["public"]['Enums']["repeat_unit"] | null,"time"?: string | null,"title": string
                  }
                  Update: {
                    "car_id"?: string | null,"category"?: Database["public"]['Enums']["appointment_category"],"created_at"?: string,"date"?: string,"household_id"?: string,"id"?: string,"note"?: string,"person_id"?: string | null,"remind_before"?: number | null,"repeat_unit"?: Database["public"]['Enums']["repeat_unit"] | null,"time"?: string | null,"title"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "appointments_car_id_fkey"
      columns: ["car_id","household_id"]
isOneToOne: false
      referencedRelation: "cars"
      referencedColumns: ["id","household_id"]
    },{
      foreignKeyName: "appointments_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "appointments_person_id_fkey"
      columns: ["person_id","household_id"]
isOneToOne: false
      referencedRelation: "people"
      referencedColumns: ["id","household_id"]
    }
                  ]
                },"cars": {
                  Row: {
                    "breakdown_phone": string,"created_at": string,"engine_oil": string,"first_registration": string | null,"fuel": string,"household_id": string,"id": string,"insurance_cost": number | null,"insurance_number": string,"insurer": string,"license_plate": string,"mileage": number | null,"name": string,"note": string,"purchase_date": string | null,"tire_pressure": string,"tire_size": string,"type_key": string,"vin": string
                  }
                  ComputedFields: never
                  Insert: {
                    "breakdown_phone"?: string,"created_at"?: string,"engine_oil"?: string,"first_registration"?: string | null,"fuel"?: string,"household_id"?: string,"id"?: string,"insurance_cost"?: number | null,"insurance_number"?: string,"insurer"?: string,"license_plate"?: string,"mileage"?: number | null,"name": string,"note"?: string,"purchase_date"?: string | null,"tire_pressure"?: string,"tire_size"?: string,"type_key"?: string,"vin"?: string
                  }
                  Update: {
                    "breakdown_phone"?: string,"created_at"?: string,"engine_oil"?: string,"first_registration"?: string | null,"fuel"?: string,"household_id"?: string,"id"?: string,"insurance_cost"?: number | null,"insurance_number"?: string,"insurer"?: string,"license_plate"?: string,"mileage"?: number | null,"name"?: string,"note"?: string,"purchase_date"?: string | null,"tire_pressure"?: string,"tire_size"?: string,"type_key"?: string,"vin"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "cars_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    }
                  ]
                },"categories": {
                  Row: {
                    "household_id": string,"id": string,"is_fallback": boolean,"list": Database["public"]['Enums']["shopping_list"],"name": string,"sort_order": number
                  }
                  ComputedFields: never
                  Insert: {
                    "household_id"?: string,"id"?: string,"is_fallback"?: boolean,"list": Database["public"]['Enums']["shopping_list"],"name": string,"sort_order": number
                  }
                  Update: {
                    "household_id"?: string,"id"?: string,"is_fallback"?: boolean,"list"?: Database["public"]['Enums']["shopping_list"],"name"?: string,"sort_order"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "categories_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    }
                  ]
                },"chat_messages": {
                  Row: {
                    "author_name": string,"created_at": string,"household_id": string,"id": string,"seq": number,"text": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "author_name"?: string,"created_at"?: string,"household_id"?: string,"id"?: string,"seq"?: number,"text": string,"user_id"?: string | null
                  }
                  Update: {
                    "author_name"?: string,"created_at"?: string,"household_id"?: string,"id"?: string,"seq"?: number,"text"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "chat_messages_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    }
                  ]
                },"contacts": {
                  Row: {
                    "birth_year_known": boolean,"birthday": string | null,"birthday_remind_before": number | null,"city": string,"created_at": string,"email": string,"first_name": string,"house_number": string,"household_id": string,"id": string,"last_name": string,"note": string,"phone": string,"postal_code": string,"street": string
                  }
                  ComputedFields: never
                  Insert: {
                    "birth_year_known"?: boolean,"birthday"?: string | null,"birthday_remind_before"?: number | null,"city"?: string,"created_at"?: string,"email"?: string,"first_name"?: string,"house_number"?: string,"household_id"?: string,"id"?: string,"last_name"?: string,"note"?: string,"phone"?: string,"postal_code"?: string,"street"?: string
                  }
                  Update: {
                    "birth_year_known"?: boolean,"birthday"?: string | null,"birthday_remind_before"?: number | null,"city"?: string,"created_at"?: string,"email"?: string,"first_name"?: string,"house_number"?: string,"household_id"?: string,"id"?: string,"last_name"?: string,"note"?: string,"phone"?: string,"postal_code"?: string,"street"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "contacts_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    }
                  ]
                },"countdowns": {
                  Row: {
                    "appointment_id": string | null,"contact_id": string | null,"counts_up": boolean,"created_at": string,"date": string | null,"household_id": string,"id": string,"pet_id": string | null,"pinned": boolean,"time": string | null,"title": string,"vacation_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "appointment_id"?: string | null,"contact_id"?: string | null,"counts_up"?: boolean,"created_at"?: string,"date"?: string | null,"household_id"?: string,"id"?: string,"pet_id"?: string | null,"pinned"?: boolean,"time"?: string | null,"title"?: string,"vacation_id"?: string | null
                  }
                  Update: {
                    "appointment_id"?: string | null,"contact_id"?: string | null,"counts_up"?: boolean,"created_at"?: string,"date"?: string | null,"household_id"?: string,"id"?: string,"pet_id"?: string | null,"pinned"?: boolean,"time"?: string | null,"title"?: string,"vacation_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "countdowns_appointment_id_household_id_fkey"
      columns: ["appointment_id","household_id"]
isOneToOne: false
      referencedRelation: "appointments"
      referencedColumns: ["id","household_id"]
    },{
      foreignKeyName: "countdowns_contact_id_household_id_fkey"
      columns: ["contact_id","household_id"]
isOneToOne: false
      referencedRelation: "contacts"
      referencedColumns: ["id","household_id"]
    },{
      foreignKeyName: "countdowns_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "countdowns_pet_id_household_id_fkey"
      columns: ["pet_id","household_id"]
isOneToOne: false
      referencedRelation: "pets"
      referencedColumns: ["id","household_id"]
    },{
      foreignKeyName: "countdowns_vacation_id_household_id_fkey"
      columns: ["vacation_id","household_id"]
isOneToOne: false
      referencedRelation: "vacations"
      referencedColumns: ["id","household_id"]
    }
                  ]
                },"expense_lists": {
                  Row: {
                    "created_at": string,"household_id": string,"id": string,"name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"household_id"?: string,"id"?: string,"name": string
                  }
                  Update: {
                    "created_at"?: string,"household_id"?: string,"id"?: string,"name"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "expense_lists_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    }
                  ]
                },"expense_members": {
                  Row: {
                    "created_at": string,"household_id": string,"id": string,"list_id": string,"name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"household_id"?: string,"id"?: string,"list_id": string,"name": string
                  }
                  Update: {
                    "created_at"?: string,"household_id"?: string,"id"?: string,"list_id"?: string,"name"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "expense_members_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "expense_members_list_id_household_id_fkey"
      columns: ["list_id","household_id"]
isOneToOne: false
      referencedRelation: "expense_lists"
      referencedColumns: ["id","household_id"]
    }
                  ]
                },"expenses": {
                  Row: {
                    "amount": number,"created_at": string,"date": string,"household_id": string,"id": string,"list_id": string,"member_id": string,"title": string,"to_member_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"created_at"?: string,"date": string,"household_id"?: string,"id"?: string,"list_id": string,"member_id": string,"title"?: string,"to_member_id"?: string | null
                  }
                  Update: {
                    "amount"?: number,"created_at"?: string,"date"?: string,"household_id"?: string,"id"?: string,"list_id"?: string,"member_id"?: string,"title"?: string,"to_member_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "expenses_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "expenses_list_id_household_id_fkey"
      columns: ["list_id","household_id"]
isOneToOne: false
      referencedRelation: "expense_lists"
      referencedColumns: ["id","household_id"]
    },{
      foreignKeyName: "expenses_member_id_list_id_fkey"
      columns: ["member_id","list_id"]
isOneToOne: false
      referencedRelation: "expense_members"
      referencedColumns: ["id","list_id"]
    },{
      foreignKeyName: "expenses_to_member_id_list_id_fkey"
      columns: ["to_member_id","list_id"]
isOneToOne: false
      referencedRelation: "expense_members"
      referencedColumns: ["id","list_id"]
    }
                  ]
                },"health_checks": {
                  Row: {
                    "check_id": string,"hidden": boolean,"household_id": string,"id": string,"interval_months": number | null,"last_date": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "check_id": string,"hidden"?: boolean,"household_id"?: string,"id"?: string,"interval_months"?: number | null,"last_date"?: string | null,"user_id"?: string
                  }
                  Update: {
                    "check_id"?: string,"hidden"?: boolean,"household_id"?: string,"id"?: string,"interval_months"?: number | null,"last_date"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "health_checks_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    }
                  ]
                },"health_profiles": {
                  Row: {
                    "birthday": string | null,"check_dates": (string)[],"checks_for": string | null,"household_id": string,"user_id": string,"vaccine_dates": (string)[],"vaccine_names": (string)[]
                  }
                  ComputedFields: never
                  Insert: {
                    "birthday"?: string | null,"check_dates"?: (string)[],"checks_for"?: string | null,"household_id"?: string,"user_id"?: string,"vaccine_dates"?: (string)[],"vaccine_names"?: (string)[]
                  }
                  Update: {
                    "birthday"?: string | null,"check_dates"?: (string)[],"checks_for"?: string | null,"household_id"?: string,"user_id"?: string,"vaccine_dates"?: (string)[],"vaccine_names"?: (string)[]
                  }
                  Relationships: [
                    {
      foreignKeyName: "health_profiles_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    }
                  ]
                },"home_cost_types": {
                  Row: {
                    "created_at": string,"home_id": string,"household_id": string,"id": string,"in_total": boolean,"name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"home_id": string,"household_id"?: string,"id"?: string,"in_total"?: boolean,"name": string
                  }
                  Update: {
                    "created_at"?: string,"home_id"?: string,"household_id"?: string,"id"?: string,"in_total"?: boolean,"name"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "home_cost_types_home_id_household_id_fkey"
      columns: ["home_id","household_id"]
isOneToOne: false
      referencedRelation: "homes"
      referencedColumns: ["id","household_id"]
    },{
      foreignKeyName: "home_cost_types_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    }
                  ]
                },"home_costs": {
                  Row: {
                    "amount": number,"created_at": string,"date": string,"household_id": string,"id": string,"type_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"created_at"?: string,"date": string,"household_id"?: string,"id"?: string,"type_id": string
                  }
                  Update: {
                    "amount"?: number,"created_at"?: string,"date"?: string,"household_id"?: string,"id"?: string,"type_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "home_costs_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "home_costs_type_id_fkey"
      columns: ["type_id","household_id"]
isOneToOne: false
      referencedRelation: "home_cost_types"
      referencedColumns: ["id","household_id"]
    }
                  ]
                },"homes": {
                  Row: {
                    "city": string,"house_number": string,"household_id": string,"id": string,"postal_code": string,"residents": number,"state": Database["public"]['Enums']["german_state"] | null,"street": string
                  }
                  ComputedFields: never
                  Insert: {
                    "city"?: string,"house_number"?: string,"household_id"?: string,"id"?: string,"postal_code"?: string,"residents"?: number,"state"?: Database["public"]['Enums']["german_state"] | null,"street"?: string
                  }
                  Update: {
                    "city"?: string,"house_number"?: string,"household_id"?: string,"id"?: string,"postal_code"?: string,"residents"?: number,"state"?: Database["public"]['Enums']["german_state"] | null,"street"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "homes_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    }
                  ]
                },"households": {
                  Row: {
                    "created_at": string,"id": string,"locked_at": string | null,"name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"locked_at"?: string | null,"name": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"locked_at"?: string | null,"name"?: string
                  }
                  Relationships: [
                    
                  ]
                },"identity_documents": {
                  Row: {
                    "created_at": string,"expiry_date": string,"household_id": string,"id": string,"kind": Database["public"]['Enums']["identity_document_kind"],"name": string,"person_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"expiry_date": string,"household_id"?: string,"id"?: string,"kind": Database["public"]['Enums']["identity_document_kind"],"name"?: string,"person_id"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"expiry_date"?: string,"household_id"?: string,"id"?: string,"kind"?: Database["public"]['Enums']["identity_document_kind"],"name"?: string,"person_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "identity_documents_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "identity_documents_person_id_household_id_fkey"
      columns: ["person_id","household_id"]
isOneToOne: false
      referencedRelation: "people"
      referencedColumns: ["id","household_id"]
    }
                  ]
                },"ingredients": {
                  Row: {
                    "category_id": string,"created_at": string,"default_unit": Database["public"]['Enums']["unit"] | null,"household_id": string,"id": string,"is_pantry": boolean,"name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "category_id": string,"created_at"?: string,"default_unit"?: Database["public"]['Enums']["unit"] | null,"household_id"?: string,"id"?: string,"is_pantry"?: boolean,"name": string
                  }
                  Update: {
                    "category_id"?: string,"created_at"?: string,"default_unit"?: Database["public"]['Enums']["unit"] | null,"household_id"?: string,"id"?: string,"is_pantry"?: boolean,"name"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "ingredients_category_id_fkey"
      columns: ["category_id","household_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id","household_id"]
    },{
      foreignKeyName: "ingredients_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    }
                  ]
                },"list_items": {
                  Row: {
                    "amount": number | null,"category_id": string,"checked_at": string | null,"created_at": string,"household_id": string,"id": string,"ingredient_id": string | null,"list": Database["public"]['Enums']["shopping_list"],"list_id": string,"meal_plan_id": string | null,"name": string,"recipe_id": string | null,"unit": Database["public"]['Enums']["unit"] | null
                  }
                  ComputedFields: never
                  Insert: {
                    "amount"?: number | null,"category_id": string,"checked_at"?: string | null,"created_at"?: string,"household_id"?: string,"id"?: string,"ingredient_id"?: string | null,"list": Database["public"]['Enums']["shopping_list"],"list_id": string,"meal_plan_id"?: string | null,"name": string,"recipe_id"?: string | null,"unit"?: Database["public"]['Enums']["unit"] | null
                  }
                  Update: {
                    "amount"?: number | null,"category_id"?: string,"checked_at"?: string | null,"created_at"?: string,"household_id"?: string,"id"?: string,"ingredient_id"?: string | null,"list"?: Database["public"]['Enums']["shopping_list"],"list_id"?: string,"meal_plan_id"?: string | null,"name"?: string,"recipe_id"?: string | null,"unit"?: Database["public"]['Enums']["unit"] | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "list_items_category_id_list_fkey"
      columns: ["category_id","list","household_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id","list","household_id"]
    },{
      foreignKeyName: "list_items_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "list_items_ingredient_id_fkey"
      columns: ["ingredient_id","household_id"]
isOneToOne: false
      referencedRelation: "ingredients"
      referencedColumns: ["id","household_id"]
    },{
      foreignKeyName: "list_items_list_id_fkey"
      columns: ["list_id","list","household_id"]
isOneToOne: false
      referencedRelation: "shopping_lists"
      referencedColumns: ["id","kind","household_id"]
    },{
      foreignKeyName: "list_items_meal_plan_id_fkey"
      columns: ["meal_plan_id","household_id"]
isOneToOne: false
      referencedRelation: "meal_plan"
      referencedColumns: ["id","household_id"]
    },{
      foreignKeyName: "list_items_recipe_id_fkey"
      columns: ["recipe_id","household_id"]
isOneToOne: false
      referencedRelation: "recipes"
      referencedColumns: ["id","household_id"]
    }
                  ]
                },"meal_plan": {
                  Row: {
                    "created_at": string,"date": string,"household_id": string,"id": string,"recipe_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"date": string,"household_id"?: string,"id"?: string,"recipe_id": string
                  }
                  Update: {
                    "created_at"?: string,"date"?: string,"household_id"?: string,"id"?: string,"recipe_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "meal_plan_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "meal_plan_recipe_id_fkey"
      columns: ["recipe_id","household_id"]
isOneToOne: false
      referencedRelation: "recipes"
      referencedColumns: ["id","household_id"]
    }
                  ]
                },"meter_readings": {
                  Row: {
                    "created_at": string,"date": string,"household_id": string,"id": string,"meter_id": string,"new_start": number | null,"value": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"date": string,"household_id"?: string,"id"?: string,"meter_id": string,"new_start"?: number | null,"value": number
                  }
                  Update: {
                    "created_at"?: string,"date"?: string,"household_id"?: string,"id"?: string,"meter_id"?: string,"new_start"?: number | null,"value"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "meter_readings_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "meter_readings_meter_id_household_id_fkey"
      columns: ["meter_id","household_id"]
isOneToOne: false
      referencedRelation: "meters"
      referencedColumns: ["id","household_id"]
    }
                  ]
                },"meters": {
                  Row: {
                    "base_price": number | null,"billing_start": string | null,"calorific_value": number | null,"created_at": string,"even_share": number,"household_id": string,"id": string,"installment": number | null,"kind": Database["public"]['Enums']["meter_kind"],"name": string,"number": string,"remind_day": number | null,"seasonal": boolean,"state_number": number | null,"unit": string,"unit_price": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "base_price"?: number | null,"billing_start"?: string | null,"calorific_value"?: number | null,"created_at"?: string,"even_share"?: number,"household_id"?: string,"id"?: string,"installment"?: number | null,"kind": Database["public"]['Enums']["meter_kind"],"name": string,"number"?: string,"remind_day"?: number | null,"seasonal"?: boolean,"state_number"?: number | null,"unit": string,"unit_price"?: number | null
                  }
                  Update: {
                    "base_price"?: number | null,"billing_start"?: string | null,"calorific_value"?: number | null,"created_at"?: string,"even_share"?: number,"household_id"?: string,"id"?: string,"installment"?: number | null,"kind"?: Database["public"]['Enums']["meter_kind"],"name"?: string,"number"?: string,"remind_day"?: number | null,"seasonal"?: boolean,"state_number"?: number | null,"unit"?: string,"unit_price"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "meters_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    }
                  ]
                },"people": {
                  Row: {
                    "color": Database["public"]['Enums']["person_color"],"created_at": string,"household_id": string,"id": string,"name": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "color": Database["public"]['Enums']["person_color"],"created_at"?: string,"household_id"?: string,"id"?: string,"name": string,"user_id"?: string | null
                  }
                  Update: {
                    "color"?: Database["public"]['Enums']["person_color"],"created_at"?: string,"household_id"?: string,"id"?: string,"name"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "people_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    }
                  ]
                },"pet_treatments": {
                  Row: {
                    "created_at": string,"due_date": string | null,"household_id": string,"id": string,"last_date": string | null,"name": string,"pet_id": string,"remind_before": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"due_date"?: string | null,"household_id"?: string,"id"?: string,"last_date"?: string | null,"name": string,"pet_id": string,"remind_before"?: number | null
                  }
                  Update: {
                    "created_at"?: string,"due_date"?: string | null,"household_id"?: string,"id"?: string,"last_date"?: string | null,"name"?: string,"pet_id"?: string,"remind_before"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "pet_treatments_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "pet_treatments_pet_id_household_id_fkey"
      columns: ["pet_id","household_id"]
isOneToOne: false
      referencedRelation: "pets"
      referencedColumns: ["id","household_id"]
    }
                  ]
                },"pet_vaccinations": {
                  Row: {
                    "batch": string,"created_at": string,"date": string,"diseases": (string)[],"household_id": string,"id": string,"pet_id": string,"practice": string,"remind_before": number | null,"vaccine": string,"valid_from": string | null,"valid_until": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "batch"?: string,"created_at"?: string,"date": string,"diseases": (string)[],"household_id"?: string,"id"?: string,"pet_id": string,"practice"?: string,"remind_before"?: number | null,"vaccine"?: string,"valid_from"?: string | null,"valid_until"?: string | null
                  }
                  Update: {
                    "batch"?: string,"created_at"?: string,"date"?: string,"diseases"?: (string)[],"household_id"?: string,"id"?: string,"pet_id"?: string,"practice"?: string,"remind_before"?: number | null,"vaccine"?: string,"valid_from"?: string | null,"valid_until"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "pet_vaccinations_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "pet_vaccinations_pet_id_household_id_fkey"
      columns: ["pet_id","household_id"]
isOneToOne: false
      referencedRelation: "pets"
      referencedColumns: ["id","household_id"]
    }
                  ]
                },"pet_weights": {
                  Row: {
                    "created_at": string,"date": string,"household_id": string,"id": string,"kilograms": number,"pet_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"date": string,"household_id"?: string,"id"?: string,"kilograms": number,"pet_id": string
                  }
                  Update: {
                    "created_at"?: string,"date"?: string,"household_id"?: string,"id"?: string,"kilograms"?: number,"pet_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "pet_weights_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "pet_weights_pet_id_fkey"
      columns: ["pet_id","household_id"]
isOneToOne: false
      referencedRelation: "pets"
      referencedColumns: ["id","household_id"]
    }
                  ]
                },"pets": {
                  Row: {
                    "birthday": string | null,"chip_date": string | null,"chip_location": string,"chip_number": string,"created_at": string,"household_id": string,"id": string,"image_path": string | null,"image_position": number,"name": string,"passport_number": string,"species": Database["public"]['Enums']["pet_species"] | null,"vet_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "birthday"?: string | null,"chip_date"?: string | null,"chip_location"?: string,"chip_number"?: string,"created_at"?: string,"household_id"?: string,"id"?: string,"image_path"?: string | null,"image_position"?: number,"name": string,"passport_number"?: string,"species"?: Database["public"]['Enums']["pet_species"] | null,"vet_id"?: string | null
                  }
                  Update: {
                    "birthday"?: string | null,"chip_date"?: string | null,"chip_location"?: string,"chip_number"?: string,"created_at"?: string,"household_id"?: string,"id"?: string,"image_path"?: string | null,"image_position"?: number,"name"?: string,"passport_number"?: string,"species"?: Database["public"]['Enums']["pet_species"] | null,"vet_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "pets_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "pets_vet_id_household_id_fkey"
      columns: ["vet_id","household_id"]
isOneToOne: false
      referencedRelation: "contacts"
      referencedColumns: ["id","household_id"]
    }
                  ]
                },"push_subscriptions": {
                  Row: {
                    "auth": string,"created_at": string,"endpoint": string,"household_id": string,"p256dh": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "auth": string,"created_at"?: string,"endpoint": string,"household_id"?: string,"p256dh": string,"user_id"?: string | null
                  }
                  Update: {
                    "auth"?: string,"created_at"?: string,"endpoint"?: string,"household_id"?: string,"p256dh"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "push_subscriptions_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    }
                  ]
                },"recipe_ingredients": {
                  Row: {
                    "amount": number | null,"household_id": string,"id": string,"ingredient_id": string,"recipe_id": string,"sort_order": number,"unit": Database["public"]['Enums']["unit"] | null
                  }
                  ComputedFields: never
                  Insert: {
                    "amount"?: number | null,"household_id"?: string,"id"?: string,"ingredient_id": string,"recipe_id": string,"sort_order"?: number,"unit"?: Database["public"]['Enums']["unit"] | null
                  }
                  Update: {
                    "amount"?: number | null,"household_id"?: string,"id"?: string,"ingredient_id"?: string,"recipe_id"?: string,"sort_order"?: number,"unit"?: Database["public"]['Enums']["unit"] | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "recipe_ingredients_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "recipe_ingredients_ingredient_id_fkey"
      columns: ["ingredient_id","household_id"]
isOneToOne: false
      referencedRelation: "ingredients"
      referencedColumns: ["id","household_id"]
    },{
      foreignKeyName: "recipe_ingredients_recipe_id_fkey"
      columns: ["recipe_id","household_id"]
isOneToOne: false
      referencedRelation: "recipes"
      referencedColumns: ["id","household_id"]
    }
                  ]
                },"recipes": {
                  Row: {
                    "archived_at": string | null,"back_image_path": string | null,"calories": number | null,"created_at": string,"description": string,"duration_minutes": number | null,"household_id": string,"id": string,"image_path": string | null,"name": string,"nutrition": Json | null,"protein": number | null,"steps": NonNullable<Json>
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"back_image_path"?: string | null,"calories"?: number | null,"created_at"?: string,"description"?: string,"duration_minutes"?: number | null,"household_id"?: string,"id"?: string,"image_path"?: string | null,"name": string,"nutrition"?: Json | null,"protein"?: number | null,"steps"?: NonNullable<Json>
                  }
                  Update: {
                    "archived_at"?: string | null,"back_image_path"?: string | null,"calories"?: number | null,"created_at"?: string,"description"?: string,"duration_minutes"?: number | null,"household_id"?: string,"id"?: string,"image_path"?: string | null,"name"?: string,"nutrition"?: Json | null,"protein"?: number | null,"steps"?: NonNullable<Json>
                  }
                  Relationships: [
                    {
      foreignKeyName: "recipes_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    }
                  ]
                },"shopping_lists": {
                  Row: {
                    "created_at": string,"household_id": string,"id": string,"is_default": boolean,"kind": Database["public"]['Enums']["shopping_list"],"name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"household_id"?: string,"id"?: string,"is_default"?: boolean,"kind": Database["public"]['Enums']["shopping_list"],"name": string
                  }
                  Update: {
                    "created_at"?: string,"household_id"?: string,"id"?: string,"is_default"?: boolean,"kind"?: Database["public"]['Enums']["shopping_list"],"name"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "shopping_lists_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    }
                  ]
                },"subscription_prices": {
                  Row: {
                    "amount": number,"created_at": string,"date": string,"household_id": string,"id": string,"subscription_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"created_at"?: string,"date": string,"household_id"?: string,"id"?: string,"subscription_id": string
                  }
                  Update: {
                    "amount"?: number,"created_at"?: string,"date"?: string,"household_id"?: string,"id"?: string,"subscription_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "subscription_prices_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "subscription_prices_subscription_id_household_id_fkey"
      columns: ["subscription_id","household_id"]
isOneToOne: false
      referencedRelation: "subscriptions"
      referencedColumns: ["id","household_id"]
    }
                  ]
                },"subscriptions": {
                  Row: {
                    "created_at": string,"end_date": string | null,"household_id": string,"id": string,"name": string,"notice_count": number,"notice_unit": Database["public"]['Enums']["repeat_unit"],"renewal_months": number,"start_date": string,"term_months": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"end_date"?: string | null,"household_id"?: string,"id"?: string,"name": string,"notice_count"?: number,"notice_unit"?: Database["public"]['Enums']["repeat_unit"],"renewal_months"?: number,"start_date": string,"term_months"?: number | null
                  }
                  Update: {
                    "created_at"?: string,"end_date"?: string | null,"household_id"?: string,"id"?: string,"name"?: string,"notice_count"?: number,"notice_unit"?: Database["public"]['Enums']["repeat_unit"],"renewal_months"?: number,"start_date"?: string,"term_months"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "subscriptions_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    }
                  ]
                },"todo_lists": {
                  Row: {
                    "created_at": string,"household_id": string,"id": string,"name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"household_id"?: string,"id"?: string,"name": string
                  }
                  Update: {
                    "created_at"?: string,"household_id"?: string,"id"?: string,"name"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "todo_lists_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    }
                  ]
                },"todos": {
                  Row: {
                    "created_at": string,"done_at": string | null,"due_date": string | null,"due_time": string | null,"household_id": string,"id": string,"list_id": string,"repeat_every": number | null,"repeat_start": string | null,"repeat_unit": Database["public"]['Enums']["repeat_unit"] | null,"title": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"done_at"?: string | null,"due_date"?: string | null,"due_time"?: string | null,"household_id"?: string,"id"?: string,"list_id": string,"repeat_every"?: number | null,"repeat_start"?: string | null,"repeat_unit"?: Database["public"]['Enums']["repeat_unit"] | null,"title": string
                  }
                  Update: {
                    "created_at"?: string,"done_at"?: string | null,"due_date"?: string | null,"due_time"?: string | null,"household_id"?: string,"id"?: string,"list_id"?: string,"repeat_every"?: number | null,"repeat_start"?: string | null,"repeat_unit"?: Database["public"]['Enums']["repeat_unit"] | null,"title"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "todos_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "todos_list_id_fkey"
      columns: ["list_id","household_id"]
isOneToOne: false
      referencedRelation: "todo_lists"
      referencedColumns: ["id","household_id"]
    }
                  ]
                },"vacation_allowances": {
                  Row: {
                    "carried_over": number,"days": number,"household_id": string,"person_id": string,"year": number
                  }
                  ComputedFields: never
                  Insert: {
                    "carried_over"?: number,"days": number,"household_id"?: string,"person_id": string,"year": number
                  }
                  Update: {
                    "carried_over"?: number,"days"?: number,"household_id"?: string,"person_id"?: string,"year"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "vacation_allowances_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "vacation_allowances_person_id_household_id_fkey"
      columns: ["person_id","household_id"]
isOneToOne: false
      referencedRelation: "people"
      referencedColumns: ["id","household_id"]
    }
                  ]
                },"vacations": {
                  Row: {
                    "created_at": string,"end_date": string,"half_end": boolean,"half_start": boolean,"household_id": string,"id": string,"person_id": string,"start_date": string,"title": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"end_date": string,"half_end"?: boolean,"half_start"?: boolean,"household_id"?: string,"id"?: string,"person_id": string,"start_date": string,"title"?: string
                  }
                  Update: {
                    "created_at"?: string,"end_date"?: string,"half_end"?: boolean,"half_start"?: boolean,"household_id"?: string,"id"?: string,"person_id"?: string,"start_date"?: string,"title"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "vacations_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "vacations_person_id_household_id_fkey"
      columns: ["person_id","household_id"]
isOneToOne: false
      referencedRelation: "people"
      referencedColumns: ["id","household_id"]
    }
                  ]
                },"vaccinations": {
                  Row: {
                    "batch": string,"created_at": string,"date": string,"diseases": (string)[],"household_id": string,"id": string,"next_date": string | null,"practice": string,"user_id": string,"vaccine": string
                  }
                  ComputedFields: never
                  Insert: {
                    "batch"?: string,"created_at"?: string,"date": string,"diseases": (string)[],"household_id"?: string,"id"?: string,"next_date"?: string | null,"practice"?: string,"user_id"?: string,"vaccine"?: string
                  }
                  Update: {
                    "batch"?: string,"created_at"?: string,"date"?: string,"diseases"?: (string)[],"household_id"?: string,"id"?: string,"next_date"?: string | null,"practice"?: string,"user_id"?: string,"vaccine"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "vaccinations_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    }
                  ]
                },"vaccine_settings": {
                  Row: {
                    "complete": boolean,"disease": string,"hidden": boolean,"household_id": string,"id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "complete"?: boolean,"disease": string,"hidden"?: boolean,"household_id"?: string,"id"?: string,"user_id"?: string
                  }
                  Update: {
                    "complete"?: boolean,"disease"?: string,"hidden"?: boolean,"household_id"?: string,"id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "vaccine_settings_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "admin_assign_user":
{ Args: { "p_household_id"?: string,"p_user_id": string }; Returns: undefined
                           },
"admin_delete_household":
{ Args: { "p_id": string,"p_name": string }; Returns: string[]
                           },
"admin_households":
{ Args: Record<PropertyKey, never>; Returns: {
              "id": string,"locked": boolean,"name": string
            }[]
                           },
"admin_save_household":
{ Args: { "p_id"?: string,"p_locked": boolean,"p_name": string }; Returns: string
                           },
"admin_users":
{ Args: Record<PropertyKey, never>; Returns: {
              "email": string,"household_id": string,"id": string,"is_admin": boolean,"last_name": string,"last_seen_at": string,"locked": boolean,"name": string,"online": boolean
            }[]
                           },
"fuel_history":
{ Args: { "p_station_id": string }; Returns: {
              "date": string,"diesel": number,"e10": number,"e5": number,"hour": number
            }[]
                           },
"my_access":
{ Args: Record<PropertyKey, never>; Returns: {
              "household_id": string,"is_admin": boolean,"status": string
            }[]
                           },
"reorder_categories":
{ Args: { "p_ids": (string)[] }; Returns: undefined
                           },
"report_online":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"save_fuel_prices":
{ Args: { "p_home_id"?: string,"p_latitude": number,"p_longitude": number,"p_prices": Json }; Returns: undefined
                           },
"save_recipe":
{ Args: { "p_description": string,"p_details"?: Json,"p_id"?: string,"p_image_path"?: string,"p_ingredients": Json,"p_name": string }; Returns: string
                           },
"set_item_category":
{ Args: { "p_category_id": string,"p_item_id": string }; Returns: undefined
                           }
          }
          Enums: {
            "appointment_category": "general"|"doctor"|"vet"|"home"|"leisure"|"travel"|"inspection"|"waste","german_state": "BW"|"BY"|"BE"|"BB"|"HB"|"HH"|"HE"|"MV"|"NI"|"NW"|"RP"|"SL"|"SN"|"ST"|"SH"|"TH","identity_document_kind": "id_card"|"passport"|"driving_license"|"other","meter_kind": "electricity"|"gas"|"water"|"hot_water"|"heat"|"other","person_color": "blue"|"orange"|"green"|"pink"|"purple"|"teal"|"yellow"|"red","pet_species": "dog"|"cat"|"rabbit","repeat_unit": "day"|"week"|"month"|"year","shopping_list": "supermarket"|"drugstore"|"hardware_store"|"other","unit": "g"|"kg"|"ml"|"l"|"piece"|"pack"|"can"|"jar"|"bunch"|"clove"|"slice"|"tbsp"|"tsp"|"pinch"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {
            "appointment_category": ["general", "doctor", "vet", "home", "leisure", "travel", "inspection", "waste"],"german_state": ["BW", "BY", "BE", "BB", "HB", "HH", "HE", "MV", "NI", "NW", "RP", "SL", "SN", "ST", "SH", "TH"],"identity_document_kind": ["id_card", "passport", "driving_license", "other"],"meter_kind": ["electricity", "gas", "water", "hot_water", "heat", "other"],"person_color": ["blue", "orange", "green", "pink", "purple", "teal", "yellow", "red"],"pet_species": ["dog", "cat", "rabbit"],"repeat_unit": ["day", "week", "month", "year"],"shopping_list": ["supermarket", "drugstore", "hardware_store", "other"],"unit": ["g", "kg", "ml", "l", "piece", "pack", "can", "jar", "bunch", "clove", "slice", "tbsp", "tsp", "pinch"]
          }
        }
} as const
