package com.gamehub.repository;

import com.gamehub.model.Group;
import org.springframework.data.mongodb.repository.MongoRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;
import java.util.List;

@Repository
public interface GroupRepository extends MongoRepository<Group, String> {
    
    Optional<Group> findByGroupCode(String groupCode);
    
    List<Group> findByMemberIdsContaining(String userId);
    
    boolean existsByGroupCode(String groupCode);
    
    List<Group> findByIsActiveTrue();
}
