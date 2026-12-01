---
title: "Examples"
sidebar:
  label: Overview
---

Every example is a complete script. Copy it into your project, or press **Run** to execute it in your browser with the current version of asn1js.

## Basics

- [Decode BER and DER](/examples/basics/decode/): turn bytes into ASN.1 objects and handle decoding errors.
- [Encode to DER](/examples/basics/encode/): build structures and get their bytes or hex.
- [Convert to JavaScript values](/examples/basics/values/): integers, BigInt, OIDs, strings, and dates.
- [Explicit and implicit tags](/examples/basics/tagging/): encode and decode context-specific tags such as `[0]`.

## Schemas

- [Validate against a schema](/examples/schemas/verify-schema/): check structure and read fields by name.
- [CHOICE and SEQUENCE OF](/examples/schemas/choice-and-repeated/): alternatives and lists with `Choice` and `Repeated`.
- [Structures inside an OCTET STRING](/examples/schemas/embedded-data/): validate encoded data nested in another value.

## Real-world data

- [Read an X.509 certificate](/examples/real-world/x509-certificate/): serial number, issuer, subject, and validity from a PEM file.
- [Read a public key](/examples/real-world/public-key/): algorithm, curve, and key bytes from a `SubjectPublicKeyInfo`.
- [Parse untrusted input](/examples/real-world/untrusted-input/): limit nesting, node count, and content length.
