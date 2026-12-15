import BASE_URL from "../config";

export const getSubcategories = async (categoryId) => {
  try {
    if (!categoryId) {
      throw new Error("Category ID is required");
    }

    const response = await fetch(
      `${BASE_URL}/subcategories?categoryId=${categoryId}`
    );

    if (!response.ok) {
      throw new Error(
        `Subcategories API failed: ${response.status}`
      );
    }

    const result = await response.json();

    console.log("Subcategories API Result:", result);

    return result;
  } catch (error) {
    console.error(
      "getSubcategories Error:",
      error
    );

    throw error;
  }
};