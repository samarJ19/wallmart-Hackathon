"""
Backend client service for communicating with the Node.js backend.
Handles product fetching, caching, and retry logic.
"""
import httpx
import asyncio
import logging
from typing import List, Dict, Optional, Any
from datetime import datetime

from config import Config
from models.data_models import Product, UserInteraction
from utils.cache import InMemoryCache

logger = logging.getLogger(__name__)


class BackendClient:
    """
    Manages communication with the backend service.
    Handles product fetching, caching, and error recovery.
    """
    
    def __init__(self):
        self.backend_url = Config.BACKEND_URL
        self.timeout = Config.BACKEND_TIMEOUT
        self.products_cache = InMemoryCache()
        self.interactions_cache = InMemoryCache()
        self.is_connected = False
        self.headers = {"x-api-key": Config.BACKEND_API_KEY} if Config.BACKEND_API_KEY else {}  
        self.products: Dict[str, Product] = {}
        self.all_interactions: List[UserInteraction] = []
    
    async def initialize(self) -> bool:
        """
        Initialize backend client by fetching products and interactions.
        Returns True if successful, False otherwise.
        """
        try:
            logger.info(f"Initializing backend client connecting to {self.backend_url}")
            
            # Fetch products
            products_result = await self._fetch_products_from_backend()
            if not products_result:
                logger.error("Failed to fetch products from backend")
                return False
            
            self.products = products_result
            self.is_connected = True
            
            logger.info(f"Successfully loaded {len(self.products)} products from backend")
            return True
            
        except Exception as e:
            logger.error(f"Failed to initialize backend client: {e}")
            self.is_connected = False
            return False
    
    async def _fetch_products_from_backend(self) -> Dict[str, Product]:
        """Fetch and parse products from backend API"""
        try:
            async with httpx.AsyncClient(timeout=self.timeout) as client:
                response = await client.get(f"{self.backend_url}/api/products/categories/list") #hiting wrong endpoint
                #based on functional requirement, we either have to add the above route or change it to an existing route.
                response.raise_for_status()
                
                data = response.json()
                categories = data.get("categories", [])
                
                all_products = {}
                total_count = 0
                
                for category_data in categories:
                    category_name = category_data.get("name")
                    products_list = category_data.get("products", [])
                    
                    if not products_list:
                        logger.warning(f"No products found for category {category_name}")
                        continue
                    
                    for product_data in products_list:
                        try:
                            product = self._parse_product_from_dict(product_data, category_name)
                            all_products[product.id] = product
                            total_count += 1
                        except Exception as e:
                            logger.error(f"Error parsing product: {e}")
                            continue
                    
                    logger.info(f"Loaded {len(products_list)} products from category {category_name}")
                
                return all_products
                
        except httpx.HTTPError as e:
            logger.error(f"Failed to fetch from backend: {e}")
            return {}
    
    async def fetch_user_interactions(self, user_id: Optional[str] = None) -> List[UserInteraction]:
        """
        Fetch user interactions from backend.
        If user_id is provided, fetch only that user's interactions.
        """
        try:
            async with httpx.AsyncClient(timeout=self.timeout) as client:
                endpoint = f"{self.backend_url}/api/users/interactions/all"
                
                response = await client.get(
                    endpoint, params={"limit": 10000}, headers=self.headers
                )
                response.raise_for_status()
                
                data = response.json()
                interactions_list = data.get("interactions", [])
                
                interactions = []
                for interaction_data in interactions_list:
                    if user_id and interaction_data.get("userId") != user_id:
                        continue
                    try:
                        interaction = self._parse_interaction_from_dict(interaction_data)
                        interactions.append(interaction)
                    except Exception as e:
                        logger.error(f"Error parsing interaction: {e}")
                        continue
                
                logger.info(f"Fetched {len(interactions)} interactions")
                return interactions
                
        except httpx.HTTPError as e:
            logger.error(f"Failed to fetch interactions from backend: {e}")
            return []
    
    @staticmethod
    def _parse_product_from_dict(data: Dict[str, Any], category: str) -> Product:
        """Parse product from backend response"""
        return Product(
            id=data["id"],
            name=data.get("name", ""),
            description=data.get("description", ""),
            price=float(data.get("price", 0)),
            category=category,
            brand=data.get("brand") or "",
            imageUrl=data.get("imageUrl") or "",
            features=data.get("features") if isinstance(data.get("features"), dict) else None,
            rating=float(data.get("rating") or 0),
            review_count=int(data.get("review_count") or 0),
            images=data.get("images") or [],
            has_3d_model=bool(data.get("has3DModel", False)),
            ar_enabled=bool(data.get("arEnabled", False))
        )
    
    @staticmethod
    def _parse_interaction_from_dict(data: Dict[str, Any]) -> UserInteraction:
        """Parse interaction from backend response"""
        return UserInteraction(
            id=data.get("id"),
            user_id=data.get("userId"),
            product_id=data.get("productId"),
            action=data.get("action"),
            reward=float(data.get("reward") or 0),
            context=data.get("context"),
            created_at=data.get("createdAt") or datetime.now().isoformat()
        )
    
    def get_product(self, product_id: str) -> Optional[Product]:
        """Get product from cache"""
        return self.products.get(product_id)
    
    def get_all_products(self) -> Dict[str, Product]:
        """Get all loaded products"""
        return self.products
    
    def get_connection_status(self) -> Dict[str, Any]:
        """Get backend connection status"""
        return {
            "connected": self.is_connected,
            "products_loaded": len(self.products),
            "backend_url": self.backend_url
        }
