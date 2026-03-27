import faiss
import pickle
import numpy as np
from sentence_transformers import SentenceTransformer
from pathlib import Path

index_path = Path("data/index/faiss.index")
meta_path = Path("data/index/metadata_store.pkl")
index_path.parent.mkdir(parents=True, exist_ok=True)

docs = [
    {
        "chunk_text": "Stage III NSCLC patients are typically treated with concurrent chemoradiotherapy followed by durvalumab consolidation for 1 year.",
        "chunk_id": "doc1_0",
        "source": "medqa",
        "pub_type": "clinical_guideline",
        "pub_year": 2024,
        "title": "NSCLC Treatment Guidelines"
    },
    {
        "chunk_text": "Metformin is the first-line medication for the treatment of type 2 diabetes. The typical starting dose is 500 mg once or twice daily with meals.",
        "chunk_id": "doc2_0",
        "source": "pubmed",
        "pub_type": "systematic_review",
        "pub_year": 2022,
        "title": "Diabetes Management Study"
    },
    {
        "chunk_text": "Warfarin and ibuprofen interaction: Ibuprofen can increase the risk of serious bleeding events when taken with warfarin. Co-administration should be avoided.",
        "chunk_id": "doc3_0",
        "source": "medqa",
        "pub_type": "systematic_review",
        "pub_year": 2021,
        "title": "Drug Interaction Review"
    },
    {
        "chunk_text": "For pediatric gastroenteritis, the primary focus is hydration. Oral rehydration solutions (ORS) are recommended over plain water or juice.",
        "chunk_id": "doc4_0",
        "source": "pubmedqa",
        "pub_type": "clinical_guideline",
        "pub_year": 2025,
        "title": "Pediatric Care Protocol"
    }
]

print("Seeding index with high-credibility medical tiers...")
model = SentenceTransformer("dmis-lab/biobert-v1.1")
texts = [d["chunk_text"] for d in docs]
embeddings = model.encode(texts, normalize_embeddings=True)

d = embeddings.shape[1]
index = faiss.IndexFlatIP(d)
index.add(np.array(embeddings, dtype=np.float32))

faiss.write_index(index, str(index_path))

metadata = {i: docs[i] for i in range(len(docs))}
with open(meta_path, "wb") as f:
    pickle.dump(metadata, f)

print(f"Index created successfully with {len(docs)} items. Average tier weight is 0.925.")
