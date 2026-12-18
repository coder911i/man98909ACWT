import React from "react";
import { Link } from "react-router-dom";
import PlaceholderImg from "../../components/ProductImage/PlaceholderImg";
import "./CategoryCard.css";

const CategoryCard = ({ image, title, link }) => {
  return (
    <Link to={link} className="category-card">
      <PlaceholderImg slot="category-card" src={image} alt={title} />
      <h4>{title}</h4>
    </Link>
  );
};

export default CategoryCard;